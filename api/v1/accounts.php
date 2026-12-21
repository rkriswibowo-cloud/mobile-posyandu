<?php
declare(strict_types=1);

function newPassword(mixed $password): string {
    if (!is_string($password) || strlen($password) < 8 || strlen($password) > 72 || str_contains($password, "\0")) {
        fail(422, 'Kata sandi harus terdiri dari 8–72 byte.');
    }
    return password_hash($password, PASSWORD_DEFAULT);
}

function guardianLinks(mixed $input): array {
    if (!is_array($input) || !array_is_list($input) || !$input) {
        fail(422, 'Akun wali harus terhubung dengan minimal satu balita.');
    }
    $links = [];
    foreach ($input as $item) {
        if (!is_array($item)) fail(422, 'Relasi balita tidak valid.');
        $id = integerField($item['balita_id'] ?? null, 'ID balita', 1, 2147483647);
        $relationship = $item['hubungan'] ?? null;
        if (isset($links[$id]) || !in_array($relationship, ['Ayah', 'Ibu', 'Wali'], true)) {
            fail(422, 'Relasi balita tidak valid atau duplikat.');
        }
        $links[$id] = $relationship;
    }
    ksort($links);
    return $links;
}

function handleAccounts(PDO $db, string $route, string $method, array $user): void {
    if ($route === 'profil' && $method === 'GET') {
        $profile = query($db, 'SELECT u.id, u.nama, u.username, u.role, p.revision AS photo_version,
            pp.jenis_petugas, pp.nomor_str, pp.nomor_sip, pp.izin_tindakan_klinis
            FROM users u
            LEFT JOIN mobile_profile_photos p ON p.user_id = u.id
            LEFT JOIN profil_petugas pp ON pp.user_id = u.id
            WHERE u.id = ?', [$user['id']])->fetch();
        if (!$profile) fail(401, 'Silakan masuk kembali.');
        $profile = hydrateUserContext($db, $profile);
        $links = query($db, 'SELECT b.id, b.nama, b.kode_desa, b.posyandu_id, ub.hubungan,
            w.nama AS nama_desa, py.nama AS nama_posyandu, p.nama AS nama_puskesmas
            FROM user_balita ub
            JOIN balita b ON b.id = ub.balita_id
            LEFT JOIN master_wilayah w ON w.kode = b.kode_desa
            LEFT JOIN master_posyandu py ON py.id = b.posyandu_id
            LEFT JOIN master_puskesmas p ON p.id = b.puskesmas_id
            WHERE ub.user_id = ? ORDER BY b.nama, b.id', [$user['id']])->fetchAll();
        $pregnancies = query($db, 'SELECT ih.id, ih.nama, ih.hpht, ih.hpl, ih.usia_kehamilan, uih.status_verifikasi
            FROM user_ibu_hamil uih JOIN ibu_hamil ih ON ih.id = uih.ibu_hamil_id
            WHERE uih.user_id = ? ORDER BY ih.id DESC', [$user['id']])->fetchAll();
        respond(200, [
            'profil' => $profile,
            'balita' => $links,
            'ibu_hamil' => $pregnancies,
            'penugasan' => $profile['penugasan'] ?? [],
        ]);
    }
    if ($route === 'ibu-hamil-saya' && $method === 'GET') {
        if ($user['role'] !== 'user' && !isSuperadmin($user)) {
            fail(403, 'Hanya akun masyarakat atau Superadmin yang dapat melihat profil kehamilan pribadi.');
        }
        $rows = isSuperadmin($user)
            ? query($db, 'SELECT id, nama, hpht, hpl, usia_kehamilan, tekanan_darah, berat_badan, catatan, kode_desa, posyandu_id FROM ibu_hamil ORDER BY id DESC')->fetchAll()
            : query($db, 'SELECT ih.id, ih.nama, ih.hpht, ih.hpl, ih.usia_kehamilan, ih.tekanan_darah, ih.berat_badan, ih.catatan, ih.kode_desa, ih.posyandu_id, uih.status_verifikasi
                FROM user_ibu_hamil uih JOIN ibu_hamil ih ON ih.id = uih.ibu_hamil_id
                WHERE uih.user_id = ? AND uih.status_verifikasi = "terverifikasi"
                ORDER BY ih.id DESC', [$user['id']])->fetchAll();
        respond(200, ['data' => $rows]);
    }
    if ($route === 'profil/foto') {
        handleProfilePhoto($db, $method, (int)$user['id']);
    }
    if ($route === 'profil/kata-sandi' && $method === 'PUT') {
        $data = body();
        $current = $data['kata_sandi_lama'] ?? null;
        $hash = newPassword($data['kata_sandi_baru'] ?? null);
        $db->beginTransaction();
        try {
            $previous = query($db, 'SELECT password FROM users WHERE id = ? FOR UPDATE', [$user['id']])->fetchColumn();
            if (!$previous || !is_string($current) || !password_verify($current, $previous)) {
                fail(422, 'Kata sandi lama tidak cocok.');
            }
            query($db, 'UPDATE users SET password = ? WHERE id = ?', [$hash, $user['id']]);
            query($db, 'DELETE FROM mobile_sessions WHERE user_id = ?', [$user['id']]);
            $db->commit();
        } catch (Throwable $error) {
            $db->rollBack();
            throw $error;
        }
        respond(200, ['ok' => true]);
    }
    if (!preg_match('~^pengguna(?:/([1-9][0-9]{0,9}))?$~', $route, $matches)) return;
    requireAccess($user, ['admin']);
    $id = isset($matches[1]) ? (int)$matches[1] : null;
    if ($method === 'GET') {
        $columns = 'SELECT u.id, u.nama, u.username, u.role, u.created_at,
            pp.jenis_petugas, pp.nomor_str, pp.nomor_sip, pp.izin_tindakan_klinis
            FROM users u
            LEFT JOIN profil_petugas pp ON pp.user_id = u.id';
        if ($id === null) {
            respond(200, ['data' => query($db, "$columns ORDER BY u.nama, u.id")->fetchAll()]);
        }
        $account = query($db, "$columns WHERE u.id = ?", [$id])->fetch();
        if (!$account) fail(404, 'Pengguna tidak ditemukan.');
        $account['relasi_balita'] = query($db, 'SELECT balita_id, hubungan FROM user_balita WHERE user_id = ? ORDER BY balita_id', [$id])->fetchAll();
        $account['relasi_ibu_hamil'] = query($db, 'SELECT ibu_hamil_id, status_verifikasi FROM user_ibu_hamil WHERE user_id = ? ORDER BY ibu_hamil_id', [$id])->fetchAll();
        respond(200, ['data' => $account]);
    }

    $deleting = $method === 'DELETE' && $id !== null;
    if (!$deleting && !(($method === 'POST' && $id === null) || ($method === 'PUT' && $id !== null))) {
        fail(405, 'Metode tidak didukung.');
    }
    $values = [];
    $links = [];
    $petugasProfile = null;
    if (!$deleting) {
        $data = body();
        $rawRole = $data['role'] ?? null;
        if (!in_array($rawRole, ['admin', 'kader', 'bidan', 'user'], true)) fail(422, 'Peran tidak valid.');
        // Konsolidasi Fase 3: role 'bidan' disimpan sebagai 'kader' dengan atribut profesi 'bidan'
        $role = $rawRole === 'bidan' ? 'kader' : $rawRole;
        $values = [
            'nama' => textField($data, 'nama', 'Nama', 100, true),
            'username' => textField($data, 'username', 'Nama pengguna', 50, true),
            'role' => $role,
        ];
        if ($id === null || array_key_exists('password', $data)) $values['password'] = newPassword($data['password'] ?? null);
        if ($role === 'user') $links = guardianLinks($data['relasi_balita'] ?? null);
        if ($role === 'kader') {
            $defaultJenis = $rawRole === 'bidan' ? 'bidan' : 'kader';
            $jenis = isset($data['jenis_petugas']) && $data['jenis_petugas'] !== '' ? (string)$data['jenis_petugas'] : $defaultJenis;
            if (!in_array($jenis, ['kader', 'bidan', 'nakes_desa'], true)) {
                fail(422, 'Jenis petugas harus kader, bidan, atau nakes_desa.');
            }
            $petugasProfile = [
                'jenis_petugas' => $jenis,
                'nomor_str' => isset($data['nomor_str']) && trim((string)$data['nomor_str']) !== '' ? substr(trim((string)$data['nomor_str']), 0, 64) : null,
                'nomor_sip' => isset($data['nomor_sip']) && trim((string)$data['nomor_sip']) !== '' ? substr(trim((string)$data['nomor_sip']), 0, 64) : null,
                'izin_tindakan_klinis' => !empty($data['izin_tindakan_klinis']) ? 1 : ($jenis === 'bidan' ? 1 : 0),
            ];
        }
    }
    $db->beginTransaction();
    try {
        $admins = query($db, "SELECT id FROM users WHERE role = 'admin' ORDER BY id FOR UPDATE")->fetchAll(PDO::FETCH_COLUMN);
        if (!in_array((int)$user['id'], array_map('intval', $admins), true)) fail(403, 'Hak akses admin sudah berubah.');
        if ($id !== null) {
            $existing = query($db, 'SELECT role FROM users WHERE id = ? FOR UPDATE', [$id])->fetchColumn();
            if (!$existing) fail(404, 'Pengguna tidak ditemukan.');
            $removingAdmin = $existing === 'admin' && ($deleting || $values['role'] !== 'admin');
            if ($removingAdmin && ($id === (int)$user['id'] || count($admins) <= 1)) {
                fail(409, 'Akun admin aktif atau admin terakhir tidak dapat dihapus atau diturunkan.');
            }
        }
        if ($deleting) {
            query($db, 'DELETE FROM users WHERE id = ?', [$id]);
            $db->commit();
            respond(200, ['ok' => true]);
        }
        foreach ($links as $childId => $relationship) {
            if (!query($db, 'SELECT id FROM balita WHERE id = ? LOCK IN SHARE MODE', [$childId])->fetchColumn()) {
                fail(422, 'Balita yang dipilih tidak ditemukan.');
            }
        }
        $accountId = saveRow($db, 'users', $values, $id);
        query($db, 'DELETE FROM user_balita WHERE user_id = ?', [$accountId]);
        foreach ($links as $childId => $relationship) {
            query($db, 'INSERT INTO user_balita (user_id, balita_id, hubungan) VALUES (?, ?, ?)', [$accountId, $childId, $relationship]);
        }
        if ($role === 'user' && isset($data['relasi_ibu_hamil']) && is_array($data['relasi_ibu_hamil'])) {
            query($db, 'DELETE FROM user_ibu_hamil WHERE user_id = ?', [$accountId]);
            foreach ($data['relasi_ibu_hamil'] as $ihLink) {
                if (!is_array($ihLink) || empty($ihLink['ibu_hamil_id'])) continue;
                $ihId = integerField($ihLink['ibu_hamil_id'], 'ID ibu hamil', 1, 2147483647);
                $ihStatus = in_array($ihLink['status_verifikasi'] ?? 'terverifikasi', ['menunggu', 'terverifikasi', 'ditolak'], true)
                    ? ($ihLink['status_verifikasi'] ?? 'terverifikasi')
                    : 'terverifikasi';
                if (query($db, 'SELECT 1 FROM ibu_hamil WHERE id = ?', [$ihId])->fetchColumn()) {
                    query(
                        $db,
                        'INSERT INTO user_ibu_hamil (user_id, ibu_hamil_id, status_verifikasi, verified_by, verified_at)
                         VALUES (?, ?, ?, ?, UTC_TIMESTAMP())',
                        [$accountId, $ihId, $ihStatus, (int)$user['id']]
                    );
                }
            }
        }
        if ($petugasProfile !== null) {
            query(
                $db,
                'INSERT INTO profil_petugas (user_id, jenis_petugas, nomor_str, nomor_sip, izin_tindakan_klinis, aktif)
                 VALUES (?, ?, ?, ?, ?, 1)
                 ON DUPLICATE KEY UPDATE
                   jenis_petugas = VALUES(jenis_petugas),
                   nomor_str = VALUES(nomor_str),
                   nomor_sip = VALUES(nomor_sip),
                   izin_tindakan_klinis = VALUES(izin_tindakan_klinis),
                   aktif = 1',
                [$accountId, $petugasProfile['jenis_petugas'], $petugasProfile['nomor_str'], $petugasProfile['nomor_sip'], $petugasProfile['izin_tindakan_klinis']]
            );
        }
        writeAuditLog(
            $db,
            (int)$user['id'],
            $id === null ? 'tambah' : 'ubah',
            'users',
            $accountId,
            ($id === null ? 'Menambah' : 'Memperbarui') . " pengguna {$values['username']} ({$values['role']})"
        );
        if ($id !== null && (isset($values['password']) || $existing !== $values['role'])) {
            query($db, 'DELETE FROM mobile_sessions WHERE user_id = ?', [$id]);
        }
        $db->commit();
    } catch (Throwable $error) {
        if ($db->inTransaction()) $db->rollBack();
        throw $error;
    }
    respond($id === null ? 201 : 200, ['id' => $accountId]);
}

function handleProfilePhoto(PDO $db, string $method, int $userId): never {
    if ($method === 'GET') {
        $photo = query($db, 'SELECT photo, mime_type FROM mobile_profile_photos WHERE user_id = ? AND revision = ?',
            [$userId, is_string($_GET['v'] ?? null) ? $_GET['v'] : ''])->fetch();
        if (!$photo) fail(404, 'Foto profil tidak ditemukan.');
        sendAppImage($photo['photo'], $photo['mime_type']);
    }
    if ($method === 'DELETE') {
        query($db, 'DELETE FROM mobile_profile_photos WHERE user_id = ?', [$userId]);
        respond(200, ['photo_version' => null]);
    }
    if ($method !== 'PUT') fail(405, 'Metode tidak didukung.');
    $data = body(MAX_IMAGE_BODY_BYTES);
    [$photo, $mime, $revision] = processAppImage($data['photo_base64'] ?? null);
    $statement = $db->prepare('INSERT INTO mobile_profile_photos (user_id, photo, mime_type, revision) VALUES (?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE photo = VALUES(photo), mime_type = VALUES(mime_type), revision = VALUES(revision)');
    $statement->bindValue(1, $userId, PDO::PARAM_INT);
    $statement->bindValue(2, $photo, PDO::PARAM_LOB);
    $statement->bindValue(3, $mime);
    $statement->bindValue(4, $revision);
    $statement->execute();
    respond(200, ['photo_version' => $revision]);
}
