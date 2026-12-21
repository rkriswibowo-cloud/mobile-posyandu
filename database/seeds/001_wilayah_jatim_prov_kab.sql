-- Smart Posyandu Multiwilayah — Seed 001: Provinsi Jawa Timur & 38 Kabupaten/Kota
-- Sumber resmi: KMK HK.01.07/MENKES/1206/2026 (halaman 19), diekstrak di rekap_kabupaten_kota.csv.
-- Catatan: Kecamatan dan Desa/Kelurahan Kemendagri BELUM tersedia pada paket ini,
-- sehingga tidak dimasukkan dan tidak dikarang.
-- Idempoten: INSERT IGNORE tidak menimpa data yang sudah ada.

SET NAMES utf8mb4;

START TRANSACTION;

INSERT IGNORE INTO master_wilayah (kode, kode_induk, tingkat, nama, aktif, versi_sumber) VALUES
('35', NULL, 'provinsi', 'Jawa Timur', 1, 'KMK HK.01.07/MENKES/1206/2026 - Semester I 2026'),
('35.01', '35', 'kabupaten_kota', 'Pacitan', 1, 'KMK HK.01.07/MENKES/1206/2026 - Semester I 2026'),
('35.02', '35', 'kabupaten_kota', 'Ponorogo', 1, 'KMK HK.01.07/MENKES/1206/2026 - Semester I 2026'),
('35.03', '35', 'kabupaten_kota', 'Trenggalek', 1, 'KMK HK.01.07/MENKES/1206/2026 - Semester I 2026'),
('35.04', '35', 'kabupaten_kota', 'Tulungagung', 1, 'KMK HK.01.07/MENKES/1206/2026 - Semester I 2026'),
('35.05', '35', 'kabupaten_kota', 'Blitar', 1, 'KMK HK.01.07/MENKES/1206/2026 - Semester I 2026'),
('35.06', '35', 'kabupaten_kota', 'Kediri', 1, 'KMK HK.01.07/MENKES/1206/2026 - Semester I 2026'),
('35.07', '35', 'kabupaten_kota', 'Malang', 1, 'KMK HK.01.07/MENKES/1206/2026 - Semester I 2026'),
('35.08', '35', 'kabupaten_kota', 'Lumajang', 1, 'KMK HK.01.07/MENKES/1206/2026 - Semester I 2026'),
('35.09', '35', 'kabupaten_kota', 'Jember', 1, 'KMK HK.01.07/MENKES/1206/2026 - Semester I 2026'),
('35.10', '35', 'kabupaten_kota', 'Banyuwangi', 1, 'KMK HK.01.07/MENKES/1206/2026 - Semester I 2026'),
('35.11', '35', 'kabupaten_kota', 'Bondowoso', 1, 'KMK HK.01.07/MENKES/1206/2026 - Semester I 2026'),
('35.12', '35', 'kabupaten_kota', 'Situbondo', 1, 'KMK HK.01.07/MENKES/1206/2026 - Semester I 2026'),
('35.13', '35', 'kabupaten_kota', 'Probolinggo', 1, 'KMK HK.01.07/MENKES/1206/2026 - Semester I 2026'),
('35.14', '35', 'kabupaten_kota', 'Pasuruan', 1, 'KMK HK.01.07/MENKES/1206/2026 - Semester I 2026'),
('35.15', '35', 'kabupaten_kota', 'Sidoarjo', 1, 'KMK HK.01.07/MENKES/1206/2026 - Semester I 2026'),
('35.16', '35', 'kabupaten_kota', 'Mojokerto', 1, 'KMK HK.01.07/MENKES/1206/2026 - Semester I 2026'),
('35.17', '35', 'kabupaten_kota', 'Jombang', 1, 'KMK HK.01.07/MENKES/1206/2026 - Semester I 2026'),
('35.18', '35', 'kabupaten_kota', 'Nganjuk', 1, 'KMK HK.01.07/MENKES/1206/2026 - Semester I 2026'),
('35.19', '35', 'kabupaten_kota', 'Madiun', 1, 'KMK HK.01.07/MENKES/1206/2026 - Semester I 2026'),
('35.20', '35', 'kabupaten_kota', 'Magetan', 1, 'KMK HK.01.07/MENKES/1206/2026 - Semester I 2026'),
('35.21', '35', 'kabupaten_kota', 'Ngawi', 1, 'KMK HK.01.07/MENKES/1206/2026 - Semester I 2026'),
('35.22', '35', 'kabupaten_kota', 'Bojonegoro', 1, 'KMK HK.01.07/MENKES/1206/2026 - Semester I 2026'),
('35.23', '35', 'kabupaten_kota', 'Tuban', 1, 'KMK HK.01.07/MENKES/1206/2026 - Semester I 2026'),
('35.24', '35', 'kabupaten_kota', 'Lamongan', 1, 'KMK HK.01.07/MENKES/1206/2026 - Semester I 2026'),
('35.25', '35', 'kabupaten_kota', 'Gresik', 1, 'KMK HK.01.07/MENKES/1206/2026 - Semester I 2026'),
('35.26', '35', 'kabupaten_kota', 'Bangkalan', 1, 'KMK HK.01.07/MENKES/1206/2026 - Semester I 2026'),
('35.27', '35', 'kabupaten_kota', 'Sampang', 1, 'KMK HK.01.07/MENKES/1206/2026 - Semester I 2026'),
('35.28', '35', 'kabupaten_kota', 'Pamekasan', 1, 'KMK HK.01.07/MENKES/1206/2026 - Semester I 2026'),
('35.29', '35', 'kabupaten_kota', 'Sumenep', 1, 'KMK HK.01.07/MENKES/1206/2026 - Semester I 2026'),
('35.71', '35', 'kabupaten_kota', 'Kota Kediri', 1, 'KMK HK.01.07/MENKES/1206/2026 - Semester I 2026'),
('35.72', '35', 'kabupaten_kota', 'Kota Blitar', 1, 'KMK HK.01.07/MENKES/1206/2026 - Semester I 2026'),
('35.73', '35', 'kabupaten_kota', 'Kota Malang', 1, 'KMK HK.01.07/MENKES/1206/2026 - Semester I 2026'),
('35.74', '35', 'kabupaten_kota', 'Kota Probolinggo', 1, 'KMK HK.01.07/MENKES/1206/2026 - Semester I 2026'),
('35.75', '35', 'kabupaten_kota', 'Kota Pasuruan', 1, 'KMK HK.01.07/MENKES/1206/2026 - Semester I 2026'),
('35.76', '35', 'kabupaten_kota', 'Kota Mojokerto', 1, 'KMK HK.01.07/MENKES/1206/2026 - Semester I 2026'),
('35.77', '35', 'kabupaten_kota', 'Kota Madiun', 1, 'KMK HK.01.07/MENKES/1206/2026 - Semester I 2026'),
('35.78', '35', 'kabupaten_kota', 'Kota Surabaya', 1, 'KMK HK.01.07/MENKES/1206/2026 - Semester I 2026'),
('35.79', '35', 'kabupaten_kota', 'Kota Batu', 1, 'KMK HK.01.07/MENKES/1206/2026 - Semester I 2026');

COMMIT;
