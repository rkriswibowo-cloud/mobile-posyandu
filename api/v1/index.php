<?php
declare(strict_types=1);

require_once __DIR__ . '/growth.php';
require_once __DIR__ . '/resources.php';
require_once __DIR__ . '/accounts.php';
require_once __DIR__ . '/branding.php';
require_once __DIR__ . '/authz.php';
require_once __DIR__ . '/master.php';

date_default_timezone_set('Asia/Jakarta');
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

function respond(int $status, array $data): never {
    http_response_code($status);
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR);
    exit;
}

final class ApiProblem extends RuntimeException {}

function fail(int $status, string $message): never {
    throw new ApiProblem($message, $status);
}

function query(PDO $db, string $sql, array $params = []): PDOStatement {
    $statement = $db->prepare($sql);
    $statement->execute($params);
    return $statement;
}

function body(int $limit = 8192): array {
    $raw = file_get_contents('php://input', false, null, 0, $limit + 1);
    if ($raw === false) fail(400, 'Format permintaan tidak valid.');
    if (strlen($raw) > $limit) fail(413, 'Ukuran permintaan melebihi batas.');
    try {
        $data = json_decode($raw, true, 32, JSON_THROW_ON_ERROR);
    } catch (JsonException) {
        fail(400, 'Format permintaan tidak valid.');
    }
    if (!is_array($data)) {
        fail(400, 'Format permintaan tidak valid.');
    }
    return $data;
}

function measurement(mixed $value, float $min, float $max, string $label): float {
    if (!is_numeric($value) || !is_finite((float)$value) || $value < $min || $value > $max) {
        fail(422, "$label harus antara $min dan $max.");
    }
    return round((float)$value, 2);
}

try {
    // Allow loopback, private LAN, and Tailscale CGNAT (100.64.0.0/10) during testing.
    $remoteIp = $_SERVER['REMOTE_ADDR'] ?? '';
    $isLoopback = in_array($remoteIp, ['127.0.0.1', '::1'], true);
    $ipLong = ip2long($remoteIp);
    $isPrivateLan = $ipLong !== false
        && filter_var($remoteIp, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE) === false;
    $isTailscale = $ipLong !== false && ($ipLong & 0xFFC00000) === 0x64400000;
    if (!$isLoopback && !$isPrivateLan && !$isTailscale) {
        fail(403, 'API pengembangan hanya tersedia dari jaringan lokal.');
    }
    $route = trim($_SERVER['PATH_INFO'] ?? '', '/');
    $method = $_SERVER['REQUEST_METHOD'];
    $db = new PDO('mysql:host=127.0.0.1;dbname=db_posyandu_mobile_dev;charset=utf8mb4', 'root', '', [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
    ]);

    if ($method === 'GET' && in_array($route, ['branding', 'branding/logo'], true)) {
        readBranding($db, $route);
    }

    if ($method === 'POST' && $route === 'login') {
        $data = body();
        $username = $data['username'] ?? null;
        $password = $data['password'] ?? null;
        if (!is_string($username) || !is_string($password) || strlen($username) > 100 || strlen($password) > 72) {
            fail(422, 'Nama pengguna atau kata sandi tidak valid.');
        }
        $user = query($db, 'SELECT u.id, u.nama, u.role, u.password, p.revision AS photo_version
            FROM users u LEFT JOIN mobile_profile_photos p ON p.user_id = u.id WHERE u.username = ?', [trim($username)])->fetch();
        if (!$user || !password_verify($password, $user['password'])) {
            fail(401, 'Nama pengguna atau kata sandi salah.');
        }
        $token = bin2hex(random_bytes(32));
        $created = query($db, 'INSERT INTO mobile_sessions (token_hash, user_id, expires_at)
            SELECT ?, id, UTC_TIMESTAMP() + INTERVAL 12 HOUR FROM users WHERE id = ? AND password = ?', [
            hash('sha256', $token), $user['id'], $user['password'],
        ]);
        if (!$created->rowCount()) fail(401, 'Silakan masuk kembali.');
        unset($user['password']);
        $user = hydrateUserContext($db, $user);
        respond(200, ['token' => $token, 'user' => $user]);
    }

    if (!preg_match('/^Bearer ([a-f0-9]{64})$/i', $_SERVER['HTTP_AUTHORIZATION'] ?? '', $matches)) {
        fail(401, 'Silakan masuk kembali.');
    }
    $hash = hash('sha256', $matches[1]);
    $user = query($db, 'SELECT u.id, u.nama, u.role, p.revision AS photo_version,
        TIMESTAMPDIFF(SECOND, UTC_TIMESTAMP(), s.expires_at) AS session_seconds FROM mobile_sessions s JOIN users u ON u.id = s.user_id
        LEFT JOIN mobile_profile_photos p ON p.user_id = u.id
        WHERE s.token_hash = ? AND s.expires_at > UTC_TIMESTAMP()', [$hash])->fetch();
    if (!$user) {
        fail(401, 'Sesi berakhir. Silakan masuk kembali.');
    }
    $sessionSeconds = (int)$user['session_seconds'];
    unset($user['session_seconds']);
    $user = hydrateUserContext($db, $user);
    if ($route === 'branding') {
        writeBranding($db, $method, $user);
    }
    $staff = isStaffRole($user);

    if ($method === 'POST' && $route === 'fallback/credential') {
        if (!$staff) fail(403, 'Hanya petugas yang dapat menyimpan pemeriksaan sementara.');
        $device = body()['device'] ?? null;
        if (!is_string($device) || !preg_match('/^[a-f0-9]{32}$/D', $device)) {
            fail(422, 'Identitas penyimpanan tidak valid.');
        }
        $secret = getenv('POSYANDU_FALLBACK_SIGNING_KEY');
        if ((!is_string($secret) || $secret === '') && is_file(__DIR__ . '/.fallback.key')) {
            $secret = trim((string)@file_get_contents(__DIR__ . '/.fallback.key'));
        }
        if (!is_string($secret) || !preg_match('/^[a-f0-9]{64}$/D', $secret)) {
            fail(503, 'Penyimpanan cadangan Google belum dikonfigurasi.');
        }
        $expires = time() + min($sessionSeconds, 43200);
        $scope = hash_hmac('sha256', 'scope:' . $user['id'] . ':' . $device, $secret);
        $claims = $scope . '.' . $expires;
        respond(200, ['credential' => $claims . '.' . hash_hmac('sha256', 'posyandu-fallback:' . $claims, $secret), 'expires' => $expires]);
    }

    if ($method === 'GET' && $route === 'me') {
        respond(200, ['user' => $user]);
    }
    if ($method === 'POST' && $route === 'logout') {
        query($db, 'DELETE FROM mobile_sessions WHERE token_hash = ?', [$hash]);
        respond(200, ['ok' => true]);
    }
    handleMasterRoutes($db, $method, $route, $user);
    handleAccounts($db, $route, $method, $user);
    handleResources($db, $route, $method, $user);
    if ($method === 'GET' && $route === 'balita') {
        $columns = 'SELECT b.id, b.nama, b.tanggal_lahir, b.kode_desa, b.puskesmas_id, b.posyandu_id,
            w.nama AS nama_desa, py.nama AS nama_posyandu, p.nama AS nama_puskesmas
            FROM balita b
            LEFT JOIN master_wilayah w ON w.kode = b.kode_desa
            LEFT JOIN master_posyandu py ON py.id = b.posyandu_id
            LEFT JOIN master_puskesmas p ON p.id = b.puskesmas_id';
        if (isSuperadmin($user)) {
            $children = query($db, "$columns ORDER BY b.nama")->fetchAll();
        } elseif (isKader($user)) {
            $scopeParams = [];
            $scopeSql = buildTerritoryScopeSql($user, 'b', $scopeParams);
            $children = query($db, "$columns WHERE $scopeSql ORDER BY b.nama", $scopeParams)->fetchAll();
        } else {
            $children = query($db, "$columns JOIN user_balita ub ON ub.balita_id = b.id WHERE ub.user_id = ? ORDER BY b.nama", [$user['id']])->fetchAll();
        }
        respond(200, ['balita' => $children]);
    }
    if (preg_match('~^balita/([1-9][0-9]{0,9})/pemeriksaan(?:/([1-9][0-9]{0,9}))?$~', $route, $matches)) {
        $id = (int)$matches[1];
        $child = accessibleChild($db, $id, $user);
        if (isset($matches[2])) {
            if ($method !== 'DELETE') fail(405, 'Metode tidak didukung.');
            requireAccess($user, ['admin', 'kader']);
            if (!query($db, 'DELETE FROM pemeriksaan_balita WHERE id = ? AND balita_id = ?', [(int)$matches[2], $id])->rowCount()) {
                fail(404, 'Pemeriksaan tidak ditemukan.');
            }
            respond(200, ['ok' => true]);
        }
        if ($method === 'GET') {
            $history = query($db, 'SELECT id, tanggal_periksa, berat_badan, tinggi_badan, lingkar_kepala, status_gizi, catatan
                FROM pemeriksaan_balita WHERE balita_id = ? ORDER BY tanggal_periksa DESC, id DESC', [$id])->fetchAll();
            respond(200, ['pemeriksaan' => $history]);
        }
        if ($method === 'POST') {
            if (!$staff) {
                fail(403, 'Hanya petugas yang dapat mencatat pemeriksaan.');
            }
            $data = body();
            $date = $data['tanggal_periksa'] ?? null;
            $parsed = is_string($date) && preg_match('/^\d{4}-\d{2}-\d{2}$/D', $date) ? DateTimeImmutable::createFromFormat('!Y-m-d', $date) : false;
            if (!$parsed || $parsed->format('Y-m-d') !== $date || $date < $child['tanggal_lahir'] || $date > date('Y-m-d')) {
                fail(422, 'Tanggal pemeriksaan harus valid dan berada antara tanggal lahir dan hari ini.');
            }
            $weight = measurement($data['berat_badan'] ?? null, 1, 50, 'Berat badan (kg)');
            $height = measurement($data['tinggi_badan'] ?? null, 30, 130, 'Tinggi badan (cm)');
            $head = isset($data['lingkar_kepala']) ? measurement($data['lingkar_kepala'], 20, 70, 'Lingkar kepala (cm)') : null;
            $notes = $data['catatan'] ?? '';
            if (!is_string($notes) || mb_strlen($notes) > 1000 || ($height < 60 && $weight > 15)) {
                fail(422, 'Periksa kembali kombinasi berat dan tinggi atau panjang catatan (maks. 1.000 karakter).');
            }
            $status = status_gizi_otomatis($child['jenis_kelamin'], $child['tanggal_lahir'], $date, $weight, $height);
            $requestId = $data['request_id'] ?? null;
            if ($requestId !== null && (!is_string($requestId) || !preg_match('/^[a-z0-9-]{20,70}$/D', $requestId))) {
                fail(422, 'ID permintaan tidak valid.');
            }
            $requestKey = $requestId === null ? null : hash('sha256', json_encode([
                $user['id'], $id, $requestId, $date, $weight, $height, $head, trim($notes),
            ], JSON_THROW_ON_ERROR));
            query($db, 'INSERT INTO pemeriksaan_balita
                (balita_id, posyandu_id, puskesmas_id, petugas_user_id, tanggal_periksa, berat_badan, tinggi_badan, lingkar_kepala, status_gizi, catatan, mobile_request_key)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE id = LAST_INSERT_ID(id)',
                [$id, $child['posyandu_id'] ?? null, $child['puskesmas_id'] ?? null, (int)$user['id'], $date, $weight, $height, $head, $status, trim($notes), $requestKey]);
            respond(201, ['id' => (int)$db->lastInsertId(), 'status_gizi' => $status]);
        }
    }
    fail(404, 'Endpoint tidak ditemukan.');
} catch (ApiProblem $error) {
    respond($error->getCode(), ['error' => $error->getMessage()]);
} catch (Throwable $error) {
    if ($error instanceof PDOException && ($error->errorInfo[1] ?? null) === 1062) {
        respond(409, ['error' => 'Nilai unik sudah digunakan. Periksa NIK atau nama pengguna.']);
    }
    error_log('Posyandu Mobile: ' . $error->getMessage());
    respond(500, ['error' => 'Terjadi gangguan pada server.']);
}
