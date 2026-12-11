<?php
declare(strict_types=1);

const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
const MAX_IMAGE_BODY_BYTES = 3 * 1024 * 1024;

function brandingDetails(PDO $db): array {
    return query($db, 'SELECT app_name, developed_by, used_by, revision AS logo_version FROM mobile_branding WHERE id = 1')->fetch()
        ?: ['app_name' => 'Smart Posyandu', 'developed_by' => null, 'used_by' => null, 'logo_version' => null];
}

function readBranding(PDO $db, string $route): never {
    if ($route === 'branding') {
        respond(200, brandingDetails($db));
    }
    $logo = query($db, 'SELECT logo, mime_type, revision FROM mobile_branding WHERE id = 1')->fetch();
    if (!$logo || !$logo['logo'] || ($_GET['v'] ?? '') !== $logo['revision']) fail(404, 'Logo tidak ditemukan.');
    header('Cache-Control: public, max-age=31536000, immutable');
    sendAppImage($logo['logo'], $logo['mime_type']);
}

function sendAppImage(string $bytes, string $mime): never {
    header('Content-Type: ' . $mime);
    header('X-Content-Type-Options: nosniff');
    header('Content-Length: ' . strlen($bytes));
    echo $bytes;
    exit;
}

function writeBranding(PDO $db, string $method, array $user): never {
    requireAccess($user, ['admin']);
    if ($method === 'DELETE') {
        query($db, 'UPDATE mobile_branding SET logo = NULL, mime_type = NULL, revision = NULL WHERE id = 1');
        respond(200, brandingDetails($db));
    }
    if ($method !== 'PUT') fail(405, 'Metode tidak didukung.');

    $data = body(MAX_IMAGE_BODY_BYTES);
    $values = [];
    foreach (['app_name' => ['Nama aplikasi', 60], 'developed_by' => ['Dikembangkan oleh', 80], 'used_by' => ['Dipakai oleh', 80]] as $key => [$label, $max]) {
        if (array_key_exists($key, $data)) {
            $values[$key] = textField($data, $key, $label, $max, $key === 'app_name');
        }
    }
    if (array_key_exists('logo_base64', $data)) {
        if ($data['logo_base64'] === null) {
            $values += ['logo' => null, 'mime_type' => null, 'revision' => null];
        } else {
            [$bytes, $mime, $revision] = processAppImage($data['logo_base64']);
            $values += ['logo' => $bytes, 'mime_type' => $mime, 'revision' => $revision];
        }
    }
    if (!$values) fail(422, 'Isi pengaturan yang ingin diubah.');
    // Column names come from the fixed fields above.
    $columns = array_keys($values);
    $placeholders = implode(', ', array_fill(0, count($columns), '?'));
    $updates = implode(', ', array_map(static fn(string $key): string => "$key = VALUES($key)", $columns));
    $statement = $db->prepare('INSERT INTO mobile_branding (id, ' . implode(', ', $columns)
        . ") VALUES (1, $placeholders) ON DUPLICATE KEY UPDATE $updates");
    foreach ($columns as $index => $column) {
        $value = $values[$column];
        $statement->bindValue($index + 1, $value, $value === null ? PDO::PARAM_NULL : ($column === 'logo' ? PDO::PARAM_LOB : PDO::PARAM_STR));
    }
    $statement->execute();
    respond(200, brandingDetails($db));
}

function processAppImage(mixed $encoded): array {
    $bytes = is_string($encoded) ? base64_decode($encoded, true) : false;
    if (!$bytes) fail(422, 'Pilih file gambar PNG atau JPG yang valid.');
    if (strlen($bytes) > MAX_IMAGE_BYTES) fail(413, 'Ukuran gambar maksimal 2 MB.');
    $image = @getimagesizefromstring($bytes);
    if (!$image || !in_array($image[2], [IMAGETYPE_PNG, IMAGETYPE_JPEG], true)
        || $image[0] < 1 || $image[1] < 1 || $image[0] > 2048 || $image[1] > 2048) {
        fail(422, 'Gunakan gambar PNG atau JPG berukuran maksimal 2.048 × 2.048 piksel.');
    }
    // Decode the file so a truncated image or text disguised as a logo cannot be published.
    $decoded = @imagecreatefromstring($bytes);
    if (!$decoded) fail(422, 'File gambar tidak dapat dibuka.');
    // Re-encode to strip metadata and publish only image data. Preserve PNG transparency.
    ob_start();
    if ($image[2] === IMAGETYPE_PNG) {
        imagesavealpha($decoded, true);
        $written = imagepng($decoded);
    } else {
        $written = imagejpeg($decoded, null, 92);
    }
    $rendered = ob_get_clean();
    if (!$written || !$rendered || strlen($rendered) > MAX_IMAGE_BYTES) fail(422, 'Pilih gambar dengan ukuran file yang lebih kecil.');
    return [$rendered, $image['mime'], hash('sha256', $rendered)];
}
