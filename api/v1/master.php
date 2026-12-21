<?php
declare(strict_types=1);

require_once __DIR__ . '/audit.php';

/**
 * Fase 1 & 2 — Master Data & Penugasan REST API.
 * Read endpoints terbuka untuk pengguna terautentikasi (sesuai cakupan);
 * Seluruh operasi tulis & staging/audit log dibatasi khusus Superadmin/Admin.
 */
function handleMasterRoutes(PDO $db, string $method, string $route, array $user): bool {
    if (!str_starts_with($route, 'master/')) {
        return false;
    }

    $isSuperadmin = in_array($user['role'] ?? '', ['superadmin', 'admin'], true);

    // ---------------------------------------------------------
    // 1. MASTER WILAYAH (GET semua, POST/PUT/DELETE Superadmin)
    // ---------------------------------------------------------
    if (preg_match('~^master/wilayah(?:/([A-Za-z0-9.\-_]{1,16}))?$~', $route, $m)) {
        $kodeParam = isset($m[1]) ? trim($m[1]) : null;
        $allowedLevels = ['provinsi', 'kabupaten_kota', 'kecamatan', 'desa_kelurahan'];
        $parentLevel = [
            'provinsi' => null,
            'kabupaten_kota' => 'provinsi',
            'kecamatan' => 'kabupaten_kota',
            'desa_kelurahan' => 'kecamatan',
        ];

        if ($method === 'GET' && $kodeParam === null) {
            $tingkat = isset($_GET['tingkat']) ? trim((string)$_GET['tingkat']) : '';
            $kodeInduk = isset($_GET['kode_induk']) ? trim((string)$_GET['kode_induk']) : '';
            $q = isset($_GET['q']) ? trim((string)$_GET['q']) : '';
            $limit = max(1, min(200, (int)($_GET['limit'] ?? 100)));
            $offset = max(0, (int)($_GET['offset'] ?? 0));

            $where = ['aktif = 1'];
            $params = [];

            if ($tingkat !== '') {
                if (!in_array($tingkat, $allowedLevels, true)) {
                    fail(422, 'Parameter tingkat wilayah tidak valid.');
                }
                $where[] = 'tingkat = ?';
                $params[] = $tingkat;
            }
            if ($kodeInduk !== '') {
                $where[] = 'kode_induk = ?';
                $params[] = $kodeInduk;
            }
            if ($q !== '') {
                $where[] = '(nama LIKE ? OR kode LIKE ?)';
                $like = '%' . $q . '%';
                $params[] = $like;
                $params[] = $like;
            }

            $sqlWhere = implode(' AND ', $where);
            $total = (int)query($db, "SELECT COUNT(*) FROM master_wilayah WHERE $sqlWhere", $params)->fetchColumn();
            $rows = query(
                $db,
                "SELECT kode, kode_induk, tingkat, nama, versi_sumber, aktif
                 FROM master_wilayah
                 WHERE $sqlWhere
                 ORDER BY kode ASC
                 LIMIT $limit OFFSET $offset",
                $params
            )->fetchAll();

            respond(200, ['data' => $rows, 'total' => $total, 'limit' => $limit, 'offset' => $offset]);
        }

        if ($method === 'GET' && $kodeParam !== null) {
            $row = query(
                $db,
                'SELECT kode, kode_induk, tingkat, nama, versi_sumber, aktif FROM master_wilayah WHERE kode = ?',
                [$kodeParam]
            )->fetch();
            if (!$row) fail(404, 'Wilayah tidak ditemukan.');
            respond(200, ['data' => $row]);
        }

        if (!$isSuperadmin) fail(403, 'Hanya Superadmin yang dapat mengelola master wilayah.');

        if ($method === 'DELETE' && $kodeParam !== null) {
            $existing = query($db, 'SELECT kode, nama FROM master_wilayah WHERE kode = ?', [$kodeParam])->fetch();
            if (!$existing) fail(404, 'Wilayah tidak ditemukan.');
            $childCount = (int)query($db, 'SELECT COUNT(*) FROM master_wilayah WHERE kode_induk = ? AND aktif = 1', [$kodeParam])->fetchColumn();
            if ($childCount > 0) {
                fail(409, 'Wilayah tidak dapat dinonaktifkan karena masih memiliki sub-wilayah aktif.');
            }
            query($db, 'UPDATE master_wilayah SET aktif = 0 WHERE kode = ?', [$kodeParam]);
            writeAuditLog($db, (int)$user['id'], 'nonaktifkan', 'master_wilayah', $kodeParam, "Menonaktifkan wilayah {$existing['nama']}");
            respond(200, ['ok' => true]);
        }

        if (($method === 'POST' && $kodeParam === null) || ($method === 'PUT' && $kodeParam !== null)) {
            $data = body();
            $kode = $method === 'POST'
                ? textField($data, 'kode', 'Kode wilayah', 16, true)
                : $kodeParam;
            if (!preg_match('/^[0-9][0-9.]{0,15}$/', $kode)) {
                fail(422, 'Format kode wilayah tidak valid (gunakan angka dan titik seperti 35.25).');
            }
            $nama = textField($data, 'nama', 'Nama wilayah', 160, true);
            $tingkat = $data['tingkat'] ?? '';
            if (!in_array($tingkat, $allowedLevels, true)) {
                fail(422, 'Tingkat wilayah harus provinsi, kabupaten_kota, kecamatan, atau desa_kelurahan.');
            }
            $kodeInduk = isset($data['kode_induk']) && trim((string)$data['kode_induk']) !== ''
                ? trim((string)$data['kode_induk'])
                : null;
            $expectedParent = $parentLevel[$tingkat];
            if ($expectedParent === null) {
                $kodeInduk = null;
            } else {
                if ($kodeInduk === null) {
                    fail(422, "Kode induk ($expectedParent) wajib diisi untuk tingkat $tingkat.");
                }
                $parentValid = query(
                    $db,
                    'SELECT kode FROM master_wilayah WHERE kode = ? AND tingkat = ? AND aktif = 1',
                    [$kodeInduk, $expectedParent]
                )->fetchColumn();
                if (!$parentValid) {
                    fail(422, "Kode induk $kodeInduk tidak ditemukan sebagai $expectedParent aktif.");
                }
            }
            $versiSumber = isset($data['versi_sumber']) && trim((string)$data['versi_sumber']) !== ''
                ? substr(trim((string)$data['versi_sumber']), 0, 100)
                : 'Input Superadmin';

            if ($method === 'POST') {
                $dup = query($db, 'SELECT kode FROM master_wilayah WHERE kode = ?', [$kode])->fetchColumn();
                if ($dup) fail(409, "Kode wilayah $kode sudah terdaftar.");
                query(
                    $db,
                    'INSERT INTO master_wilayah (kode, kode_induk, tingkat, nama, aktif, versi_sumber)
                     VALUES (?, ?, ?, ?, 1, ?)',
                    [$kode, $kodeInduk, $tingkat, $nama, $versiSumber]
                );
                writeAuditLog($db, (int)$user['id'], 'tambah', 'master_wilayah', $kode, "Menambah $tingkat $nama", ['kode_induk' => $kodeInduk]);
                respond(201, ['kode' => $kode]);
            } else {
                $exists = query($db, 'SELECT kode FROM master_wilayah WHERE kode = ?', [$kode])->fetchColumn();
                if (!$exists) fail(404, 'Wilayah tidak ditemukan.');
                query(
                    $db,
                    'UPDATE master_wilayah SET kode_induk = ?, tingkat = ?, nama = ?, aktif = 1, versi_sumber = ? WHERE kode = ?',
                    [$kodeInduk, $tingkat, $nama, $versiSumber, $kode]
                );
                writeAuditLog($db, (int)$user['id'], 'ubah', 'master_wilayah', $kode, "Memperbarui $tingkat $nama", ['kode_induk' => $kodeInduk]);
                respond(200, ['ok' => true, 'kode' => $kode]);
            }
        }
        fail(405, 'Metode tidak didukung.');
    }

    // ---------------------------------------------------------
    // 2. STAGING PUSKESMAS (Khusus Superadmin/Admin)
    // ---------------------------------------------------------
    if ($route === 'master/puskesmas/staging') {
        if ($method !== 'GET') fail(405, 'Metode tidak diizinkan.');
        if (!$isSuperadmin) fail(403, 'Hanya Superadmin yang dapat melihat data staging Puskesmas.');

        $kodeKab = isset($_GET['kode_kabupaten_kota']) ? trim((string)$_GET['kode_kabupaten_kota']) : '';
        $q = isset($_GET['q']) ? trim((string)$_GET['q']) : '';
        $limit = max(1, min(200, (int)($_GET['limit'] ?? 50)));
        $offset = max(0, (int)($_GET['offset'] ?? 0));

        $where = ['1 = 1'];
        $params = [];
        if ($kodeKab !== '') {
            $where[] = 'kode_kabupaten_kota = ?';
            $params[] = $kodeKab;
        }
        if ($q !== '') {
            $where[] = '(nama LIKE ? OR kecamatan LIKE ? OR kode_registrasi LIKE ?)';
            $like = '%' . $q . '%';
            $params[] = $like;
            $params[] = $like;
            $params[] = $like;
        }
        $sqlWhere = implode(' AND ', $where);
        $total = (int)query($db, "SELECT COUNT(*) FROM staging_puskesmas_jatim_2026 WHERE $sqlWhere", $params)->fetchColumn();
        $rows = query(
            $db,
            "SELECT kode_registrasi, nama, alamat, kecamatan, kabupaten_kota, provinsi,
                    kode_provinsi, kode_kabupaten_kota, kode_kecamatan, jenis_pelayanan,
                    karakteristik_wilayah_kerja, versi_sumber, halaman_pdf, no_sumber
             FROM staging_puskesmas_jatim_2026
             WHERE $sqlWhere
             ORDER BY no_sumber ASC
             LIMIT $limit OFFSET $offset",
            $params
        )->fetchAll();

        respond(200, ['data' => $rows, 'total' => $total, 'limit' => $limit, 'offset' => $offset]);
    }

    if ($route === 'master/puskesmas/staging/rekap') {
        if ($method !== 'GET') fail(405, 'Metode tidak diizinkan.');
        if (!$isSuperadmin) fail(403, 'Hanya Superadmin yang dapat melihat rekap staging Puskesmas.');

        $summary = query(
            $db,
            "SELECT
                COUNT(*) AS total,
                COUNT(DISTINCT kode_registrasi) AS kode_unik,
                COUNT(DISTINCT kode_kabupaten_kota) AS total_kab_kota,
                SUM(jenis_pelayanan = 'rawat_inap') AS rawat_inap,
                SUM(jenis_pelayanan = 'non_rawat_inap') AS non_rawat_inap,
                SUM(kode_kecamatan IS NOT NULL AND kode_kecamatan <> '') AS kode_kecamatan_terisi
             FROM staging_puskesmas_jatim_2026"
        )->fetch();
        $rekap = query(
            $db,
            "SELECT kode_kabupaten_kota, kabupaten_kota,
                    SUM(jenis_pelayanan = 'non_rawat_inap') AS non_rawat_inap,
                    SUM(jenis_pelayanan = 'rawat_inap') AS rawat_inap,
                    COUNT(*) AS jumlah
             FROM staging_puskesmas_jatim_2026
             GROUP BY kode_kabupaten_kota, kabupaten_kota
             ORDER BY kode_kabupaten_kota ASC"
        )->fetchAll();

        respond(200, ['summary' => $summary, 'rekap' => $rekap]);
    }

    if ($route === 'master/puskesmas/staging/preview-kecamatan') {
        if ($method !== 'GET') fail(405, 'Metode tidak diizinkan.');
        if (!$isSuperadmin) fail(403, 'Hanya Superadmin yang dapat menjalankan preview pencocokan kecamatan.');

        $rows = query(
            $db,
            "SELECT s.kode_kabupaten_kota, s.kabupaten_kota, s.kecamatan,
                    COUNT(DISTINCT s.kode_registrasi) AS jumlah_puskesmas,
                    COUNT(DISTINCT w.kode) AS jumlah_kandidat,
                    GROUP_CONCAT(DISTINCT CONCAT(w.kode, ' : ', w.nama) ORDER BY w.kode SEPARATOR '; ') AS kandidat
             FROM staging_puskesmas_jatim_2026 s
             LEFT JOIN master_wilayah kab
               ON kab.kode = s.kode_kabupaten_kota AND kab.tingkat = 'kabupaten_kota' AND kab.aktif = 1
             LEFT JOIN master_wilayah w
               ON w.kode_induk = kab.kode AND w.tingkat = 'kecamatan' AND w.aktif = 1
              AND LOWER(TRIM(w.nama)) = LOWER(TRIM(s.kecamatan))
             GROUP BY s.kode_kabupaten_kota, s.kabupaten_kota, s.kecamatan
             ORDER BY s.kode_kabupaten_kota, s.kecamatan"
        )->fetchAll();

        respond(200, [
            'data' => $rows,
            'catatan' => 'Kandidat pencocokan bersifat read-only dan bukan otorisasi pemetaan otomatis.',
        ]);
    }

    // ---------------------------------------------------------
    // 3. MASTER PUSKESMAS (GET semua, POST/PUT/DELETE Superadmin)
    // ---------------------------------------------------------
    if (preg_match('~^master/puskesmas(?:/([1-9][0-9]{0,9}))?$~', $route, $m)) {
        $id = isset($m[1]) ? (int)$m[1] : null;
        if ($method === 'GET' && $id === null) {
            $kodeKecamatan = isset($_GET['kode_kecamatan']) ? trim((string)$_GET['kode_kecamatan']) : '';
            $kodeKab = isset($_GET['kode_kabupaten_kota']) ? trim((string)$_GET['kode_kabupaten_kota']) : '';
            $q = isset($_GET['q']) ? trim((string)$_GET['q']) : '';
            $limit = max(1, min(200, (int)($_GET['limit'] ?? 50)));
            $offset = max(0, (int)($_GET['offset'] ?? 0));

            $where = ['p.aktif = 1'];
            $params = [];
            if ($kodeKecamatan !== '') {
                $where[] = 'p.kode_kecamatan = ?';
                $params[] = $kodeKecamatan;
            }
            if ($kodeKab !== '') {
                $where[] = 'w.kode_induk = ?';
                $params[] = $kodeKab;
            }
            if ($q !== '') {
                $where[] = '(p.nama LIKE ? OR p.kode_registrasi LIKE ?)';
                $like = '%' . $q . '%';
                $params[] = $like;
                $params[] = $like;
            }
            $sqlWhere = implode(' AND ', $where);
            $total = (int)query(
                $db,
                "SELECT COUNT(*) FROM master_puskesmas p LEFT JOIN master_wilayah w ON w.kode = p.kode_kecamatan WHERE $sqlWhere",
                $params
            )->fetchColumn();
            $rows = query(
                $db,
                "SELECT p.id, p.kode_registrasi, p.kode_satusehat, p.nama,
                        p.kode_kecamatan, w.nama AS nama_kecamatan,
                        w.kode_induk AS kode_kabupaten_kota, kab.nama AS nama_kabupaten_kota,
                        p.kode_desa_lokasi, p.alamat, p.jenis_pelayanan, p.versi_sumber, p.aktif
                 FROM master_puskesmas p
                 LEFT JOIN master_wilayah w ON w.kode = p.kode_kecamatan
                 LEFT JOIN master_wilayah kab ON kab.kode = w.kode_induk
                 WHERE $sqlWhere
                 ORDER BY p.nama ASC
                 LIMIT $limit OFFSET $offset",
                $params
            )->fetchAll();

            respond(200, ['data' => $rows, 'total' => $total, 'limit' => $limit, 'offset' => $offset]);
        }

        if ($method === 'GET' && $id !== null) {
            $row = query(
                $db,
                "SELECT p.*, w.nama AS nama_kecamatan, w.kode_induk AS kode_kabupaten_kota, kab.nama AS nama_kabupaten_kota
                 FROM master_puskesmas p
                 LEFT JOIN master_wilayah w ON w.kode = p.kode_kecamatan
                 LEFT JOIN master_wilayah kab ON kab.kode = w.kode_induk
                 WHERE p.id = ?",
                [$id]
            )->fetch();
            if (!$row) fail(404, 'Puskesmas tidak ditemukan.');
            respond(200, ['data' => $row]);
        }

        if (!$isSuperadmin) fail(403, 'Hanya Superadmin yang dapat mengelola master Puskesmas.');

        if ($method === 'DELETE' && $id !== null) {
            $existing = query($db, 'SELECT nama FROM master_puskesmas WHERE id = ?', [$id])->fetch();
            if (!$existing) fail(404, 'Puskesmas tidak ditemukan.');
            query($db, 'UPDATE master_puskesmas SET aktif = 0 WHERE id = ?', [$id]);
            writeAuditLog($db, (int)$user['id'], 'nonaktifkan', 'master_puskesmas', $id, "Menonaktifkan Puskesmas {$existing['nama']}");
            respond(200, ['ok' => true]);
        }

        if (($method === 'POST' && $id === null) || ($method === 'PUT' && $id !== null)) {
            $data = body();
            $kodeReg = textField($data, 'kode_registrasi', 'Kode registrasi', 32, true);
            $nama = textField($data, 'nama', 'Nama Puskesmas', 160, true);
            $kodeKec = textField($data, 'kode_kecamatan', 'Kode kecamatan', 16, true);
            $kodeSatusehat = isset($data['kode_satusehat']) && trim((string)$data['kode_satusehat']) !== ''
                ? substr(trim((string)$data['kode_satusehat']), 0, 64)
                : null;
            $kodeDesa = isset($data['kode_desa_lokasi']) && trim((string)$data['kode_desa_lokasi']) !== ''
                ? substr(trim((string)$data['kode_desa_lokasi']), 0, 16)
                : null;
            $alamat = isset($data['alamat']) ? trim((string)$data['alamat']) : null;
            $jenis = $data['jenis_pelayanan'] ?? null;
            if (!in_array($jenis, ['rawat_inap', 'non_rawat_inap'], true)) {
                fail(422, 'Jenis pelayanan harus rawat_inap atau non_rawat_inap.');
            }
            $kecValid = query($db, "SELECT kode FROM master_wilayah WHERE kode = ? AND tingkat = 'kecamatan' AND aktif = 1", [$kodeKec])->fetchColumn();
            if (!$kecValid) fail(422, 'Kode kecamatan tidak valid atau tidak ditemukan.');
            if ($kodeDesa !== null) {
                $desaValid = query($db, "SELECT kode FROM master_wilayah WHERE kode = ? AND kode_induk = ? AND tingkat = 'desa_kelurahan' AND aktif = 1", [$kodeDesa, $kodeKec])->fetchColumn();
                if (!$desaValid) fail(422, 'Kode desa lokasi tidak berada pada kecamatan tersebut.');
            }

            try {
                if ($method === 'POST') {
                    query(
                        $db,
                        'INSERT INTO master_puskesmas (kode_registrasi, kode_satusehat, nama, kode_kecamatan, kode_desa_lokasi, alamat, jenis_pelayanan, versi_sumber, aktif)
                         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)',
                        [$kodeReg, $kodeSatusehat, $nama, $kodeKec, $kodeDesa, $alamat, $jenis, 'Input Superadmin']
                    );
                    $newId = (int)$db->lastInsertId();
                    writeAuditLog($db, (int)$user['id'], 'tambah', 'master_puskesmas', $newId, "Menambah Puskesmas $nama", ['kode_registrasi' => $kodeReg]);
                    respond(201, ['id' => $newId]);
                } else {
                    $exists = query($db, 'SELECT id FROM master_puskesmas WHERE id = ?', [$id])->fetchColumn();
                    if (!$exists) fail(404, 'Puskesmas tidak ditemukan.');
                    query(
                        $db,
                        'UPDATE master_puskesmas
                         SET kode_registrasi = ?, kode_satusehat = ?, nama = ?, kode_kecamatan = ?,
                             kode_desa_lokasi = ?, alamat = ?, jenis_pelayanan = ?, aktif = 1
                         WHERE id = ?',
                        [$kodeReg, $kodeSatusehat, $nama, $kodeKec, $kodeDesa, $alamat, $jenis, $id]
                    );
                    writeAuditLog($db, (int)$user['id'], 'ubah', 'master_puskesmas', $id, "Memperbarui Puskesmas $nama", ['kode_registrasi' => $kodeReg]);
                    respond(200, ['ok' => true, 'id' => $id]);
                }
            } catch (PDOException $e) {
                if ($e->getCode() === '23000') fail(409, 'Kode registrasi atau kode SATUSEHAT sudah terdaftar.');
                throw $e;
            }
        }
        fail(405, 'Metode tidak didukung.');
    }

    // ---------------------------------------------------------
    // 4. PEMETAAN DESA BINAAN PUSKESMAS (puskesmas_wilayah_binaan)
    // ---------------------------------------------------------
    if (preg_match('~^master/wilayah-binaan(?:/([1-9][0-9]{0,9}))?$~', $route, $m)) {
        $id = isset($m[1]) ? (int)$m[1] : null;
        if ($method === 'GET' && $id === null) {
            $kodeDesa = isset($_GET['kode_desa']) ? trim((string)$_GET['kode_desa']) : '';
            $puskesmasId = isset($_GET['puskesmas_id']) ? (int)$_GET['puskesmas_id'] : 0;
            $kodeKecamatan = isset($_GET['kode_kecamatan']) ? trim((string)$_GET['kode_kecamatan']) : '';

            $where = ['b.aktif = 1'];
            $params = [];
            if ($kodeDesa !== '') {
                $where[] = 'b.kode_desa = ?';
                $params[] = $kodeDesa;
            }
            if ($puskesmasId > 0) {
                $where[] = 'b.puskesmas_id = ?';
                $params[] = $puskesmasId;
            }
            if ($kodeKecamatan !== '') {
                $where[] = 'w.kode_induk = ?';
                $params[] = $kodeKecamatan;
            }

            $sqlWhere = implode(' AND ', $where);
            $rows = query(
                $db,
                "SELECT b.id, b.puskesmas_id, p.kode_registrasi, p.nama AS nama_puskesmas,
                        p.jenis_pelayanan, b.kode_desa, w.nama AS nama_desa,
                        kec.kode AS kode_kecamatan, kec.nama AS nama_kecamatan,
                        b.status_verifikasi, b.catatan, b.verified_at
                 FROM puskesmas_wilayah_binaan b
                 JOIN master_puskesmas p ON p.id = b.puskesmas_id AND p.aktif = 1
                 JOIN master_wilayah w ON w.kode = b.kode_desa AND w.aktif = 1
                 LEFT JOIN master_wilayah kec ON kec.kode = w.kode_induk
                 WHERE $sqlWhere
                 ORDER BY p.nama ASC, w.nama ASC",
                $params
            )->fetchAll();

            respond(200, [
                'data' => $rows,
                'status' => $kodeDesa !== '' && empty($rows) ? 'menunggu_verifikasi' : 'ok',
            ]);
        }

        if (!$isSuperadmin) fail(403, 'Hanya Superadmin yang dapat mengelola pemetaan desa binaan.');

        if ($method === 'DELETE' && $id !== null) {
            $existing = query($db, 'SELECT puskesmas_id, kode_desa FROM puskesmas_wilayah_binaan WHERE id = ?', [$id])->fetch();
            if (!$existing) fail(404, 'Pemetaan desa binaan tidak ditemukan.');
            query($db, 'UPDATE puskesmas_wilayah_binaan SET aktif = 0, status_verifikasi = "nonaktif" WHERE id = ?', [$id]);
            writeAuditLog($db, (int)$user['id'], 'nonaktifkan', 'puskesmas_wilayah_binaan', $id, "Menonaktifkan desa binaan {$existing['kode_desa']}", $existing);
            respond(200, ['ok' => true]);
        }

        if ($method === 'PUT' && $id !== null) {
            $data = body();
            $status = $data['status_verifikasi'] ?? 'terverifikasi';
            if (!in_array($status, ['terverifikasi', 'menunggu_verifikasi', 'nonaktif'], true)) {
                fail(422, 'Status verifikasi tidak valid.');
            }
            $catatan = isset($data['catatan']) ? trim((string)$data['catatan']) : null;
            $aktif = $status === 'nonaktif' ? 0 : 1;
            $verifiedBy = $status === 'terverifikasi' ? (int)$user['id'] : null;
            $verifiedAtSql = $status === 'terverifikasi' ? 'UTC_TIMESTAMP()' : 'NULL';
            $existing = query($db, 'SELECT id, kode_desa FROM puskesmas_wilayah_binaan WHERE id = ?', [$id])->fetch();
            if (!$existing) fail(404, 'Pemetaan desa binaan tidak ditemukan.');
            query(
                $db,
                "UPDATE puskesmas_wilayah_binaan SET aktif = ?, status_verifikasi = ?, catatan = ?, verified_by = ?, verified_at = $verifiedAtSql WHERE id = ?",
                [$aktif, $status, $catatan, $verifiedBy, $id]
            );
            writeAuditLog($db, (int)$user['id'], 'ubah', 'puskesmas_wilayah_binaan', $id, "Memperbarui status desa binaan {$existing['kode_desa']} menjadi $status");
            respond(200, ['ok' => true, 'id' => $id]);
        }

        if ($method === 'POST' && $id === null) {
            $data = body();
            $puskesmasId = integerField($data['puskesmas_id'] ?? null, 'ID Puskesmas', 1, 2147483647);
            $kodeDesa = textField($data, 'kode_desa', 'Kode desa', 16, true);
            $status = $data['status_verifikasi'] ?? 'terverifikasi';
            if (!in_array($status, ['terverifikasi', 'menunggu_verifikasi'], true)) {
                fail(422, 'Status verifikasi tidak valid.');
            }
            $catatan = isset($data['catatan']) ? trim((string)$data['catatan']) : null;

            $pkm = query($db, 'SELECT nama FROM master_puskesmas WHERE id = ? AND aktif = 1', [$puskesmasId])->fetch();
            if (!$pkm) fail(422, 'Puskesmas tidak ditemukan.');
            $desa = query($db, "SELECT nama FROM master_wilayah WHERE kode = ? AND tingkat = 'desa_kelurahan' AND aktif = 1", [$kodeDesa])->fetch();
            if (!$desa) fail(422, 'Kode desa/kelurahan tidak valid.');

            $verifiedBy = $status === 'terverifikasi' ? (int)$user['id'] : null;
            $verifiedAtSql = $status === 'terverifikasi' ? 'UTC_TIMESTAMP()' : 'NULL';

            $existing = query($db, 'SELECT id FROM puskesmas_wilayah_binaan WHERE puskesmas_id = ? AND kode_desa = ?', [$puskesmasId, $kodeDesa])->fetchColumn();
            if ($existing) {
                query(
                    $db,
                    "UPDATE puskesmas_wilayah_binaan
                     SET aktif = 1, status_verifikasi = ?, catatan = ?, verified_by = ?, verified_at = $verifiedAtSql
                     WHERE id = ?",
                    [$status, $catatan, $verifiedBy, $existing]
                );
                $targetId = (int)$existing;
            } else {
                query(
                    $db,
                    "INSERT INTO puskesmas_wilayah_binaan (puskesmas_id, kode_desa, aktif, status_verifikasi, catatan, verified_by, verified_at)
                     VALUES (?, ?, 1, ?, ?, ?, $verifiedAtSql)",
                    [$puskesmasId, $kodeDesa, $status, $catatan, $verifiedBy]
                );
                $targetId = (int)$db->lastInsertId();
            }
            writeAuditLog($db, (int)$user['id'], 'petakan', 'puskesmas_wilayah_binaan', $targetId, "Memetakan desa {$desa['nama']} ke Puskesmas {$pkm['nama']}");
            respond(201, ['id' => $targetId]);
        }
        fail(405, 'Metode tidak didukung.');
    }

    // ---------------------------------------------------------
    // 5. MASTER POSYANDU (GET semua, POST/PUT/DELETE Superadmin)
    // ---------------------------------------------------------
    if (preg_match('~^master/posyandu(?:/([1-9][0-9]{0,9}))?$~', $route, $m)) {
        $id = isset($m[1]) ? (int)$m[1] : null;
        if ($method === 'GET' && $id === null) {
            $kodeDesa = isset($_GET['kode_desa']) ? trim((string)$_GET['kode_desa']) : '';
            $puskesmasId = isset($_GET['puskesmas_id']) ? (int)$_GET['puskesmas_id'] : 0;
            $q = isset($_GET['q']) ? trim((string)$_GET['q']) : '';

            $where = ['py.aktif = 1'];
            $params = [];
            if ($kodeDesa !== '') {
                $where[] = 'py.kode_desa = ?';
                $params[] = $kodeDesa;
            }
            if ($puskesmasId > 0) {
                $where[] = 'py.puskesmas_id = ?';
                $params[] = $puskesmasId;
            }
            if ($q !== '') {
                $where[] = 'py.nama LIKE ?';
                $params[] = '%' . $q . '%';
            }

            $sqlWhere = implode(' AND ', $where);
            $rows = query(
                $db,
                "SELECT py.id, py.kode_posyandu, py.nama, py.kode_desa, w.nama AS nama_desa,
                        kec.kode AS kode_kecamatan, kec.nama AS nama_kecamatan,
                        py.puskesmas_id, p.nama AS nama_puskesmas, py.alamat, py.rt, py.rw
                 FROM master_posyandu py
                 JOIN master_wilayah w ON w.kode = py.kode_desa
                 LEFT JOIN master_wilayah kec ON kec.kode = w.kode_induk
                 JOIN master_puskesmas p ON p.id = py.puskesmas_id
                 WHERE $sqlWhere
                 ORDER BY py.nama ASC",
                $params
            )->fetchAll();

            respond(200, ['data' => $rows]);
        }

        if (!$isSuperadmin) fail(403, 'Hanya Superadmin yang dapat mengelola master Posyandu.');

        if ($method === 'DELETE' && $id !== null) {
            $existing = query($db, 'SELECT nama FROM master_posyandu WHERE id = ?', [$id])->fetch();
            if (!$existing) fail(404, 'Posyandu tidak ditemukan.');
            query($db, 'UPDATE master_posyandu SET aktif = 0 WHERE id = ?', [$id]);
            writeAuditLog($db, (int)$user['id'], 'nonaktifkan', 'master_posyandu', $id, "Menonaktifkan Posyandu {$existing['nama']}");
            respond(200, ['ok' => true]);
        }

        if (($method === 'POST' && $id === null) || ($method === 'PUT' && $id !== null)) {
            $data = body();
            $nama = textField($data, 'nama', 'Nama Posyandu', 160, true);
            $kodeDesa = textField($data, 'kode_desa', 'Kode desa', 16, true);
            $puskesmasId = integerField($data['puskesmas_id'] ?? null, 'ID Puskesmas', 1, 2147483647);
            $kodePosyandu = isset($data['kode_posyandu']) && trim((string)$data['kode_posyandu']) !== ''
                ? substr(trim((string)$data['kode_posyandu']), 0, 40)
                : null;
            $alamat = isset($data['alamat']) ? trim((string)$data['alamat']) : null;
            $rt = isset($data['rt']) ? substr(trim((string)$data['rt']), 0, 10) : null;
            $rw = isset($data['rw']) ? substr(trim((string)$data['rw']), 0, 10) : null;

            $desaValid = query($db, "SELECT kode FROM master_wilayah WHERE kode = ? AND tingkat = 'desa_kelurahan' AND aktif = 1", [$kodeDesa])->fetchColumn();
            if (!$desaValid) fail(422, 'Kode desa/kelurahan tidak valid.');
            $pkmValid = query($db, 'SELECT id FROM master_puskesmas WHERE id = ? AND aktif = 1', [$puskesmasId])->fetchColumn();
            if (!$pkmValid) fail(422, 'Puskesmas tidak ditemukan.');

            try {
                if ($method === 'POST') {
                    query(
                        $db,
                        'INSERT INTO master_posyandu (kode_posyandu, nama, kode_desa, puskesmas_id, alamat, rt, rw, aktif)
                         VALUES (?, ?, ?, ?, ?, ?, ?, 1)',
                        [$kodePosyandu, $nama, $kodeDesa, $puskesmasId, $alamat, $rt, $rw]
                    );
                    $newId = (int)$db->lastInsertId();
                    writeAuditLog($db, (int)$user['id'], 'tambah', 'master_posyandu', $newId, "Menambah Posyandu $nama", ['kode_desa' => $kodeDesa, 'puskesmas_id' => $puskesmasId]);
                    respond(201, ['id' => $newId]);
                } else {
                    $exists = query($db, 'SELECT id FROM master_posyandu WHERE id = ?', [$id])->fetchColumn();
                    if (!$exists) fail(404, 'Posyandu tidak ditemukan.');
                    query(
                        $db,
                        'UPDATE master_posyandu
                         SET kode_posyandu = ?, nama = ?, kode_desa = ?, puskesmas_id = ?, alamat = ?, rt = ?, rw = ?, aktif = 1
                         WHERE id = ?',
                        [$kodePosyandu, $nama, $kodeDesa, $puskesmasId, $alamat, $rt, $rw, $id]
                    );
                    writeAuditLog($db, (int)$user['id'], 'ubah', 'master_posyandu', $id, "Memperbarui Posyandu $nama");
                    respond(200, ['ok' => true, 'id' => $id]);
                }
            } catch (PDOException $e) {
                if ($e->getCode() === '23000') fail(409, 'Kode Posyandu sudah digunakan.');
                throw $e;
            }
        }
        fail(405, 'Metode tidak didukung.');
    }

    // ---------------------------------------------------------
    // 6. PENUGASAN PETUGAS (penugasan_petugas)
    // ---------------------------------------------------------
    if (preg_match('~^master/penugasan(?:/([1-9][0-9]{0,9}))?$~', $route, $m)) {
        $id = isset($m[1]) ? (int)$m[1] : null;
        if (!$isSuperadmin) fail(403, 'Hanya Superadmin yang dapat mengelola penugasan petugas.');

        if ($method === 'GET' && $id === null) {
            $userId = isset($_GET['user_id']) ? (int)$_GET['user_id'] : 0;
            $where = ['pg.aktif = 1'];
            $params = [];
            if ($userId > 0) {
                $where[] = 'pg.user_id = ?';
                $params[] = $userId;
            }
            $sqlWhere = implode(' AND ', $where);
            $rows = query(
                $db,
                "SELECT pg.id, pg.user_id, u.nama AS nama_petugas, u.username, u.role,
                        pp.jenis_petugas, pg.puskesmas_id, p.nama AS nama_puskesmas,
                        pg.kode_desa, w.nama AS nama_desa,
                        pg.posyandu_id, py.nama AS nama_posyandu,
                        pg.jenis_cakupan, pg.tanggal_mulai, pg.tanggal_selesai, pg.catatan
                 FROM penugasan_petugas pg
                 JOIN users u ON u.id = pg.user_id
                 LEFT JOIN profil_petugas pp ON pp.user_id = pg.user_id
                 LEFT JOIN master_puskesmas p ON p.id = pg.puskesmas_id
                 LEFT JOIN master_wilayah w ON w.kode = pg.kode_desa
                 LEFT JOIN master_posyandu py ON py.id = pg.posyandu_id
                 WHERE $sqlWhere
                 ORDER BY pg.tanggal_mulai DESC, pg.id DESC",
                $params
            )->fetchAll();

            respond(200, ['data' => $rows]);
        }

        if ($method === 'DELETE' && $id !== null) {
            $existing = query($db, 'SELECT user_id FROM penugasan_petugas WHERE id = ?', [$id])->fetch();
            if (!$existing) fail(404, 'Penugasan tidak ditemukan.');
            query($db, 'UPDATE penugasan_petugas SET aktif = 0 WHERE id = ?', [$id]);
            writeAuditLog($db, (int)$user['id'], 'nonaktifkan', 'penugasan_petugas', $id, "Menonaktifkan penugasan petugas user_id={$existing['user_id']}");
            respond(200, ['ok' => true]);
        }

        if ($method === 'PUT' && $id !== null) {
            $data = body();
            $existing = query($db, 'SELECT id, user_id, tanggal_mulai FROM penugasan_petugas WHERE id = ?', [$id])->fetch();
            if (!$existing) fail(404, 'Penugasan tidak ditemukan.');
            $tanggalMulai = isset($data['tanggal_mulai']) ? trim((string)$data['tanggal_mulai']) : $existing['tanggal_mulai'];
            if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $tanggalMulai)) {
                fail(422, 'Tanggal mulai harus berformat YYYY-MM-DD.');
            }
            $tanggalSelesai = isset($data['tanggal_selesai']) && trim((string)$data['tanggal_selesai']) !== ''
                ? trim((string)$data['tanggal_selesai']) : null;
            if ($tanggalSelesai !== null && (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $tanggalSelesai) || $tanggalSelesai < $tanggalMulai)) {
                fail(422, 'Tanggal selesai tidak valid.');
            }
            $catatan = isset($data['catatan']) ? trim((string)$data['catatan']) : null;
            $aktif = isset($data['aktif']) ? ((int)$data['aktif'] ? 1 : 0) : 1;
            query(
                $db,
                'UPDATE penugasan_petugas SET tanggal_mulai = ?, tanggal_selesai = ?, catatan = ?, aktif = ? WHERE id = ?',
                [$tanggalMulai, $tanggalSelesai, $catatan, $aktif, $id]
            );
            writeAuditLog($db, (int)$user['id'], 'ubah', 'penugasan_petugas', $id, "Memperbarui penugasan petugas user_id={$existing['user_id']}");
            respond(200, ['ok' => true, 'id' => $id]);
        }

        if ($method === 'POST' && $id === null) {
            $data = body();
            $targetUserId = integerField($data['user_id'] ?? null, 'ID petugas', 1, 2147483647);
            $cakupan = $data['jenis_cakupan'] ?? 'posyandu';
            if (!in_array($cakupan, ['desa', 'posyandu'], true)) {
                fail(422, 'Jenis cakupan harus desa atau posyandu.');
            }
            $puskesmasId = isset($data['puskesmas_id']) && $data['puskesmas_id'] !== null && $data['puskesmas_id'] !== ''
                ? integerField($data['puskesmas_id'], 'ID Puskesmas', 1, 2147483647) : null;
            $kodeDesa = isset($data['kode_desa']) && trim((string)$data['kode_desa']) !== ''
                ? substr(trim((string)$data['kode_desa']), 0, 16) : null;
            $posyanduId = isset($data['posyandu_id']) && $data['posyandu_id'] !== null && $data['posyandu_id'] !== ''
                ? integerField($data['posyandu_id'], 'ID Posyandu', 1, 2147483647) : null;
            $tanggalMulai = isset($data['tanggal_mulai']) ? trim((string)$data['tanggal_mulai']) : date('Y-m-d');
            if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $tanggalMulai)) {
                fail(422, 'Tanggal mulai harus berformat YYYY-MM-DD.');
            }
            $tanggalSelesai = isset($data['tanggal_selesai']) && trim((string)$data['tanggal_selesai']) !== ''
                ? trim((string)$data['tanggal_selesai']) : null;
            if ($tanggalSelesai !== null && (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $tanggalSelesai) || $tanggalSelesai < $tanggalMulai)) {
                fail(422, 'Tanggal selesai tidak valid.');
            }
            $catatan = isset($data['catatan']) ? trim((string)$data['catatan']) : null;

            if ($cakupan === 'desa' && $kodeDesa === null) {
                fail(422, 'Kode desa wajib diisi untuk cakupan desa.');
            }
            if ($cakupan === 'posyandu' && $posyanduId === null) {
                fail(422, 'Posyandu wajib dipilih untuk cakupan posyandu.');
            }

            $targetUser = query($db, 'SELECT id, nama, role FROM users WHERE id = ?', [$targetUserId])->fetch();
            if (!$targetUser) fail(422, 'Akun petugas tidak ditemukan.');
            if (!in_array($targetUser['role'], ['kader', 'bidan'], true)) {
                fail(422, 'Penugasan wilayah hanya untuk akun petugas (kader/bidan).');
            }
            if ($posyanduId !== null) {
                $py = query($db, 'SELECT id, kode_desa, puskesmas_id FROM master_posyandu WHERE id = ? AND aktif = 1', [$posyanduId])->fetch();
                if (!$py) fail(422, 'Posyandu tidak ditemukan.');
                $kodeDesa = $py['kode_desa'];
                $puskesmasId = (int)$py['puskesmas_id'];
            }
            if ($kodeDesa !== null) {
                $desaValid = query($db, "SELECT kode FROM master_wilayah WHERE kode = ? AND tingkat = 'desa_kelurahan' AND aktif = 1", [$kodeDesa])->fetchColumn();
                if (!$desaValid) fail(422, 'Kode desa tidak valid.');
            }

            query(
                $db,
                'INSERT INTO penugasan_petugas (user_id, puskesmas_id, kode_desa, posyandu_id, jenis_cakupan, tanggal_mulai, tanggal_selesai, aktif, ditetapkan_oleh, catatan)
                 VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?)',
                [$targetUserId, $puskesmasId, $kodeDesa, $posyanduId, $cakupan, $tanggalMulai, $tanggalSelesai, (int)$user['id'], $catatan]
            );
            $newId = (int)$db->lastInsertId();
            writeAuditLog($db, (int)$user['id'], 'tugaskan', 'penugasan_petugas', $newId, "Menugaskan {$targetUser['nama']} ($cakupan)", ['kode_desa' => $kodeDesa, 'posyandu_id' => $posyanduId]);
            respond(201, ['id' => $newId]);
        }
        fail(405, 'Metode tidak didukung.');
    }

    // ---------------------------------------------------------
    // 7. AUDIT LOG (Khusus Superadmin/Admin)
    // ---------------------------------------------------------
    if ($route === 'master/audit-log') {
        if ($method !== 'GET') fail(405, 'Metode tidak diizinkan.');
        if (!$isSuperadmin) fail(403, 'Hanya Superadmin yang dapat melihat audit log.');
        $limit = max(1, min(100, (int)($_GET['limit'] ?? 50)));
        $offset = max(0, (int)($_GET['offset'] ?? 0));
        $rows = query(
            $db,
            "SELECT a.id, a.actor_user_id, u.nama AS actor_nama, a.aksi, a.entitas, a.entitas_id,
                    a.ringkasan, a.created_at
             FROM audit_log a
             LEFT JOIN users u ON u.id = a.actor_user_id
             ORDER BY a.id DESC
             LIMIT $limit OFFSET $offset"
        )->fetchAll();
        respond(200, ['data' => $rows]);
    }

    fail(404, 'Endpoint master data tidak ditemukan.');
}
