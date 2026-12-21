<?php
declare(strict_types=1);

// Import master_wilayah_jawa_timur_lengkap.csv ke tabel master_wilayah (idempoten, aman transaksi).
// Jalankan via CLI: php database/import_wilayah_jatim.php

$csvPath = __DIR__ . '/master_wilayah_jawa_timur_lengkap.csv';
if (!is_file($csvPath)) {
    fwrite(STDERR, "File tidak ditemukan: $csvPath\n");
    exit(1);
}

$fp = fopen($csvPath, 'rb');
if (!$fp) {
    fwrite(STDERR, "Gagal membuka file CSV.\n");
    exit(1);
}

$header = fgetcsv($fp, 0, ',');
if (!$header) {
    fwrite(STDERR, "Header CSV kosong.\n");
    exit(1);
}
// Strip UTF-8 BOM jika ada
$header[0] = preg_replace('/^\xEF\xBB\xBF/', '', (string)$header[0]);
$colIndex = array_flip($header);

$requiredCols = [
    'kode_provinsi', 'nama_provinsi',
    'kode_kabupaten_kota', 'nama_kabupaten_kota',
    'kode_kecamatan', 'nama_kecamatan',
    'kode_desa_kelurahan', 'nama_desa_kelurahan',
    'versi_sumber',
];
foreach ($requiredCols as $col) {
    if (!isset($colIndex[$col])) {
        fwrite(STDERR, "Kolom wajib tidak ditemukan: $col\n");
        exit(1);
    }
}

$prov = [];
$kab = [];
$kec = [];
$desa = [];
$rowsRead = 0;

while (($row = fgetcsv($fp, 0, ',')) !== false) {
    if (count($row) < count($requiredCols)) {
        continue;
    }
    $rowsRead++;
    $kp = trim((string)$row[$colIndex['kode_provinsi']]);
    $np = trim((string)$row[$colIndex['nama_provinsi']]);
    $kk = trim((string)$row[$colIndex['kode_kabupaten_kota']]);
    $nk = trim((string)$row[$colIndex['nama_kabupaten_kota']]);
    $kc = trim((string)$row[$colIndex['kode_kecamatan']]);
    $nc = trim((string)$row[$colIndex['nama_kecamatan']]);
    $kd = trim((string)$row[$colIndex['kode_desa_kelurahan']]);
    $nd = trim((string)$row[$colIndex['nama_desa_kelurahan']]);
    $vs = trim((string)$row[$colIndex['versi_sumber']]);

    if ($kp !== '') $prov[$kp] = [$kp, null, 'provinsi', $np, $vs];
    if ($kk !== '') $kab[$kk] = [$kk, $kp, 'kabupaten_kota', $nk, $vs];
    if ($kc !== '') $kec[$kc] = [$kc, $kk, 'kecamatan', $nc, $vs];
    if ($kd !== '') $desa[$kd] = [$kd, $kc, 'desa_kelurahan', $nd, $vs];
}
fclose($fp);

$db = new PDO('mysql:host=127.0.0.1;dbname=db_posyandu_mobile_dev;charset=utf8mb4', 'root', '', [
    PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
    PDO::ATTR_EMULATE_PREPARES => false,
]);

$stmt = $db->prepare(
    'INSERT INTO master_wilayah (kode, kode_induk, tingkat, nama, aktif, versi_sumber)
     VALUES (?, ?, ?, ?, 1, ?)
     ON DUPLICATE KEY UPDATE
       kode_induk = VALUES(kode_induk),
       tingkat = VALUES(tingkat),
       nama = VALUES(nama),
       versi_sumber = VALUES(versi_sumber)'
);

$db->beginTransaction();
try {
    foreach ([$prov, $kab, $kec, $desa] as $bucket) {
        foreach ($bucket as $item) {
            $stmt->execute($item);
        }
    }
    $db->commit();
} catch (Throwable $e) {
    $db->rollBack();
    fwrite(STDERR, 'Import gagal (rolled back): ' . $e->getMessage() . "\n");
    exit(1);
}

echo "Baris CSV dibaca: $rowsRead\n";
echo 'Unik di CSV -> prov=' . count($prov) . ', kab=' . count($kab) . ', kec=' . count($kec) . ', desa=' . count($desa) . "\n";

$counts = $db->query('SELECT tingkat, COUNT(*) AS jumlah FROM master_wilayah GROUP BY tingkat ORDER BY FIELD(tingkat, "provinsi","kabupaten_kota","kecamatan","desa_kelurahan")')->fetchAll(PDO::FETCH_ASSOC);
foreach ($counts as $c) {
    echo "DB {$c['tingkat']}: {$c['jumlah']}\n";
}
