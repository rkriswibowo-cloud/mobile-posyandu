<?php
declare(strict_types=1);

function requireAccess(array $user, array $roles): void {
    if (!in_array($user['role'], $roles, true)) {
        fail(403, 'Anda tidak memiliki akses untuk tindakan ini.');
    }
}

function textField(array $data, string $field, string $label, int $max, bool $required = false, ?string $pattern = null): ?string {
    $value = $data[$field] ?? '';
    if (!is_string($value)) fail(422, "$label harus berupa teks.");
    $value = trim($value);
    if ($value === '' && !$required) return null;
    if ($value === '' || mb_strlen($value) > $max || ($pattern !== null && !preg_match($pattern, $value))) {
        fail(422, "$label tidak valid.");
    }
    return $value;
}

function dateField(array $data, string $field, string $label, bool $required = false, bool $pastOnly = false): ?string {
    $date = textField($data, $field, $label, 10, $required, '/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/D');
    if ($date === null) return null;
    $parsed = DateTimeImmutable::createFromFormat('!Y-m-d', $date);
    if (!$parsed || $parsed->format('Y-m-d') !== $date || $date < '1000-01-01' || ($pastOnly && $date > date('Y-m-d'))) {
        fail(422, "$label tidak valid.");
    }
    return $date;
}

function integerField(mixed $value, string $label, int $min, int $max): int {
    if ((!is_int($value) && !is_string($value)) || !ctype_digit((string)$value) || $value < $min || $value > $max) {
        fail(422, "$label harus berupa bilangan bulat antara $min dan $max.");
    }
    return (int)$value;
}

// Table and column identifiers come only from the fixed resource definitions.
function saveRow(PDO $db, string $table, array $values, ?int $id): int {
    $columns = array_keys($values);
    $parameters = array_values($values);
    if ($id === null) {
        $placeholders = implode(', ', array_fill(0, count($columns), '?'));
        query($db, "INSERT INTO $table (" . implode(', ', $columns) . ") VALUES ($placeholders)", $parameters);
        return (int)$db->lastInsertId();
    }
    $assignments = array_map(static fn(string $column): string => "$column = ?", $columns);
    query($db, "UPDATE $table SET " . implode(', ', $assignments) . ' WHERE id = ?', [...$parameters, $id]);
    return $id;
}

function resourceValues(string $table, array $data): array {
    if ($table === 'jadwal_posyandu') {
        return [
            'tanggal' => dateField($data, 'tanggal', 'Tanggal kegiatan', true),
            'jam' => textField($data, 'jam', 'Jam kegiatan', 8, true, '/^(?:[01][0-9]|2[0-3]):[0-5][0-9](?::[0-5][0-9])?$/D'),
            'kegiatan' => textField($data, 'kegiatan', 'Nama kegiatan', 150, true),
            'lokasi' => textField($data, 'lokasi', 'Lokasi', 150),
            'keterangan' => textField($data, 'keterangan', 'Keterangan', 1000),
        ];
    }
    if ($table === 'jenis_imunisasi') {
        return [
            'nama' => textField($data, 'nama', 'Nama imunisasi', 100, true),
            'usia_bulan' => integerField($data['usia_bulan'] ?? 0, 'Usia dalam bulan', 0, 2147483647),
            'keterangan' => textField($data, 'keterangan', 'Keterangan', 1000),
        ];
    }
    $isChild = $table === 'balita';
    $identity = [
        'nik' => textField($data, 'nik', 'NIK (16 digit)', 16, false, '/^[0-9]{16}$/D'),
        'nama' => textField($data, 'nama', 'Nama', 100, true),
        'tanggal_lahir' => dateField($data, 'tanggal_lahir', 'Tanggal lahir', $isChild, true),
        'alamat' => textField($data, 'alamat', 'Alamat', 1000),
        'no_hp' => textField($data, 'no_hp', 'Nomor HP', 16, false, '/^\+?[0-9]{8,15}$/D'),
    ];
    if ($isChild) {
        return $identity + [
            'jenis_kelamin' => textField($data, 'jenis_kelamin', 'Jenis kelamin', 1, true, '/^[LP]$/D'),
            'nama_ayah' => textField($data, 'nama_ayah', 'Nama ayah', 100),
            'nama_ibu' => textField($data, 'nama_ibu', 'Nama ibu', 100),
        ];
    }
    $hpht = dateField($data, 'hpht', 'HPHT');
    $hpl = dateField($data, 'hpl', 'HPL');
    if ($hpht !== null && $hpl !== null && $hpl < $hpht) fail(422, 'HPL tidak boleh sebelum HPHT.');
    return $identity + [
        'hpht' => $hpht,
        'hpl' => $hpl,
        'usia_kehamilan' => integerField($data['usia_kehamilan'] ?? 0, 'Usia kehamilan', 0, 45),
        'tekanan_darah' => textField($data, 'tekanan_darah', 'Tekanan darah', 7, false, '~^[0-9]{2,3}/[0-9]{2,3}$~D'),
        'berat_badan' => isset($data['berat_badan']) ? measurement($data['berat_badan'], 0.01, 999.99, 'Berat badan (kg)') : null,
        'catatan' => textField($data, 'catatan', 'Catatan', 1000),
    ];
}

function handleResources(PDO $db, string $route, string $method, array $user): void {
    $staff = ['admin', 'kader', 'bidan'];
    $operators = ['admin', 'kader'];
    if ($method === 'GET' && $route === 'laporan/bulanan') {
        requireAccess($user, $operators);
        $period = $_GET['periode'] ?? '';
        if (!is_string($period) || !preg_match('/^[1-9][0-9]{3}-(0[1-9]|1[0-2])$/D', $period) || $period > date('Y-m')) {
            fail(422, 'Pilih periode yang valid hingga bulan berjalan.');
        }
        $start = new DateTimeImmutable($period . '-01');
        $range = [$start->format('Y-m-d'), $start->modify('+1 month')->format('Y-m-d')];
        $summary = query($db, "SELECT p.pemeriksaan, p.balita_diperiksa, p.pemeriksaan_mobile,
                i.imunisasi_diberikan, j.jadwal
            FROM (SELECT COUNT(*) AS pemeriksaan, COUNT(DISTINCT balita_id) AS balita_diperiksa,
                      COUNT(mobile_request_key) AS pemeriksaan_mobile
                  FROM pemeriksaan_balita WHERE tanggal_periksa >= ? AND tanggal_periksa < ?) p
            CROSS JOIN (SELECT COUNT(*) AS imunisasi_diberikan FROM riwayat_imunisasi
                  WHERE tanggal_imunisasi >= ? AND tanggal_imunisasi < ? AND status = 'sudah') i
            CROSS JOIN (SELECT COUNT(*) AS jadwal FROM jadwal_posyandu WHERE tanggal >= ? AND tanggal < ?) j",
            [...$range, ...$range, ...$range])->fetch();
        respond(200, ['periode' => $period, 'dibuat_pada' => date(DATE_ATOM), 'ringkasan' => array_map('intval', $summary)]);
    }
    if ($method === 'GET' && $route === 'dashboard') {
        $upcoming = query($db, 'SELECT id, tanggal, jam, kegiatan, lokasi, keterangan FROM jadwal_posyandu
            WHERE tanggal >= ? ORDER BY tanggal, jam, id LIMIT 5', [date('Y-m-d')])->fetchAll();
        if ($user['role'] === 'user') {
            $data = query($db, 'SELECT COUNT(*) FROM user_balita WHERE user_id = ?', [$user['id']])->fetchColumn();
            respond(200, ['jumlah_balita' => (int)$data, 'jadwal_berikutnya' => $upcoming]);
        }
        requireAccess($user, $staff);
        $data = query($db, 'SELECT (SELECT COUNT(*) FROM balita) AS jumlah_balita,
            (SELECT COUNT(*) FROM ibu_hamil) AS jumlah_ibu_hamil,
            (SELECT COUNT(*) FROM pemeriksaan_balita) AS jumlah_pemeriksaan')->fetch();
        respond(200, $data + ['jadwal_berikutnya' => $upcoming]);
    }

    if (preg_match('~^balita/([1-9][0-9]{0,9})/imunisasi(?:/([1-9][0-9]{0,9}))?$~', $route, $matches)) {
        handleImmunizations($db, (int)$matches[1], isset($matches[2]) ? (int)$matches[2] : null, $method, $user);
    }
    if ($method === 'GET' && preg_match('~^balita/([1-9][0-9]{0,9})/pertumbuhan$~', $route, $matches)) {
        $id = (int)$matches[1];
        $child = accessibleChild($db, $id, $user);
        $records = query($db, 'SELECT id, tanggal_periksa, berat_badan, tinggi_badan, lingkar_kepala, status_gizi, catatan
            FROM pemeriksaan_balita WHERE balita_id = ? ORDER BY tanggal_periksa, id', [$id])->fetchAll();
        foreach ($records as &$record) {
            $age = usia_bulan($child['tanggal_lahir'], $record['tanggal_periksa']);
            $standard = who_standard($child['jenis_kelamin'], $age);
            $record += ['usia_bulan' => $age, 'median_berat_badan' => $standard['bb_median'], 'median_tinggi_badan' => $standard['tb_median']];
        }
        unset($record);
        respond(200, ['balita' => $child, 'pertumbuhan' => $records]);
    }

    if (!preg_match('~^(balita|ibu-hamil|jadwal|jenis-imunisasi)(?:/([1-9][0-9]{0,9}))?$~', $route, $matches)) return;
    $resource = $matches[1];
    $id = isset($matches[2]) ? (int)$matches[2] : null;
    if ($resource === 'balita' && $method === 'GET' && $id === null) return;
    [$table, $readRoles, $writeRoles, $order] = match ($resource) {
        'balita' => ['balita', $staff, $operators, 'nama, id'],
        'ibu-hamil' => ['ibu_hamil', $staff, $operators, 'id DESC'],
        'jadwal' => ['jadwal_posyandu', [...$staff, 'user'], $operators, 'tanggal, jam, id'],
        'jenis-imunisasi' => ['jenis_imunisasi', ['admin'], ['admin'], 'usia_bulan, id'],
    };
    requireAccess($user, $method === 'GET' ? $readRoles : $writeRoles);
    if ($method === 'GET') {
        $filters = [];
        $params = [];
        if ($resource === 'jadwal' && $user['role'] === 'user') {
            $filters[] = 'tanggal >= ?';
            $params[] = date('Y-m-d');
        }
        if ($id !== null) {
            $filters[] = 'id = ?';
            $params[] = $id;
        }
        $where = $filters ? ' WHERE ' . implode(' AND ', $filters) : '';
        $result = query($db, "SELECT * FROM $table$where ORDER BY $order", $params);
        if ($id === null) respond(200, ['data' => $result->fetchAll()]);
        $row = $result->fetch();
        if (!$row) fail(404, 'Data tidak ditemukan.');
        respond(200, ['data' => $row]);
    }
    if ($method === 'DELETE' && $id !== null) {
        if (!query($db, "DELETE FROM $table WHERE id = ?", [$id])->rowCount()) fail(404, 'Data tidak ditemukan.');
        respond(200, ['ok' => true]);
    }
    if (($method === 'POST' && $id === null) || ($method === 'PUT' && $id !== null)) {
        $values = resourceValues($table, body());
        if ($id !== null && !query($db, "SELECT 1 FROM $table WHERE id = ?", [$id])->fetchColumn()) fail(404, 'Data tidak ditemukan.');
        respond($id === null ? 201 : 200, ['id' => saveRow($db, $table, $values, $id)]);
    }
    fail(405, 'Metode tidak didukung.');
}

function accessibleChild(PDO $db, int $id, array $user): array {
    $child = $user['role'] === 'user'
        ? query($db, 'SELECT b.id, b.nama, b.jenis_kelamin, b.tanggal_lahir FROM balita b
            JOIN user_balita ub ON ub.balita_id = b.id WHERE b.id = ? AND ub.user_id = ?', [$id, $user['id']])->fetch()
        : query($db, 'SELECT id, nama, jenis_kelamin, tanggal_lahir FROM balita WHERE id = ?', [$id])->fetch();
    if (!$child) fail(404, 'Balita tidak ditemukan.');
    return $child;
}

function handleImmunizations(PDO $db, int $childId, ?int $id, string $method, array $user): never {
    if ($method === 'GET' && $id === null) {
        $child = accessibleChild($db, $childId, $user);
        $records = query($db, 'SELECT r.id, r.jenis_imunisasi_id, r.tanggal_imunisasi, r.status, r.catatan, j.nama AS nama_imunisasi
            FROM riwayat_imunisasi r JOIN jenis_imunisasi j ON j.id = r.jenis_imunisasi_id
            WHERE r.balita_id = ? ORDER BY r.tanggal_imunisasi DESC, r.id DESC', [$childId])->fetchAll();
        $result = ['balita' => $child, 'imunisasi' => $records];
        if (in_array($user['role'], ['admin', 'kader'], true)) {
            $result['pilihan_jenis_imunisasi'] = query($db, 'SELECT id, nama FROM jenis_imunisasi ORDER BY usia_bulan, id')->fetchAll();
        }
        respond(200, $result);
    }
    requireAccess($user, ['admin', 'kader']);
    if ($method === 'DELETE' && $id !== null) {
        if (!query($db, 'DELETE FROM riwayat_imunisasi WHERE id = ? AND balita_id = ?', [$id, $childId])->rowCount()) {
            fail(404, 'Riwayat imunisasi tidak ditemukan.');
        }
        respond(200, ['ok' => true]);
    }
    if (!(($method === 'POST' && $id === null) || ($method === 'PUT' && $id !== null))) {
        fail(405, 'Metode tidak didukung.');
    }
    $child = accessibleChild($db, $childId, $user);
    $data = body();
    $status = $data['status'] ?? null;
    if (!in_array($status, ['sudah', 'belum', 'terlambat'], true)) fail(422, 'Status imunisasi tidak valid.');
    $date = dateField($data, 'tanggal_imunisasi', 'Tanggal imunisasi', true, $status === 'sudah');
    if ($date < $child['tanggal_lahir']) fail(422, 'Tanggal imunisasi tidak boleh sebelum tanggal lahir.');
    $typeId = integerField($data['jenis_imunisasi_id'] ?? null, 'Jenis imunisasi', 1, 2147483647);
    if (!query($db, 'SELECT 1 FROM jenis_imunisasi WHERE id = ?', [$typeId])->fetchColumn()) fail(422, 'Jenis imunisasi tidak ditemukan.');
    $notes = textField($data, 'catatan', 'Catatan', 1000);
    if ($id === null) {
        $created = saveRow($db, 'riwayat_imunisasi', [
            'balita_id' => $childId, 'jenis_imunisasi_id' => $typeId,
            'tanggal_imunisasi' => $date, 'status' => $status, 'catatan' => $notes,
        ], null);
        respond(201, ['id' => $created]);
    }
    if (!query($db, 'SELECT 1 FROM riwayat_imunisasi WHERE id = ? AND balita_id = ?', [$id, $childId])->fetchColumn()) {
        fail(404, 'Riwayat imunisasi tidak ditemukan.');
    }
    query($db, 'UPDATE riwayat_imunisasi SET jenis_imunisasi_id = ?, tanggal_imunisasi = ?, status = ?, catatan = ?
        WHERE id = ? AND balita_id = ?', [$typeId, $date, $status, $notes, $id, $childId]);
    respond(200, ['id' => $id]);
}
