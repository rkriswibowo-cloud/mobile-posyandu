-- Smart Posyandu Multiwilayah — Mapping Terverifikasi Kecamatan Staging Puskesmas Jatim 2026
-- Sumber Puskesmas: KMK HK.01.07/MENKES/1206/2026 (976 record)
-- Sumber Wilayah: Kepmendagri 300.2.2-2138/2025 (master_wilayah_jawa_timur_lengkap.csv)
-- 660 kombinasi (968 Puskesmas) cocok persis 1 kandidat (case-insensitive trim).
-- 5 kombinasi (8 Puskesmas) berbeda spasi/ejaan/apostrof yang diverifikasi manual 1-ke-1 di bawah.
-- Tidak ada data yang dikarang; seluruh 976 kode_kecamatan valid terhadap master_wilayah.

SET NAMES utf8mb4;

START TRANSACTION;

-- 1. Cocok unik persis (968 Puskesmas)
UPDATE staging_puskesmas_jatim_2026 s
JOIN master_wilayah kab
  ON kab.kode = s.kode_kabupaten_kota AND kab.tingkat = 'kabupaten_kota' AND kab.aktif = 1
JOIN master_wilayah kec
  ON kec.kode_induk = kab.kode AND kec.tingkat = 'kecamatan' AND kec.aktif = 1
 AND LOWER(TRIM(kec.nama)) = LOWER(TRIM(s.kecamatan))
SET s.kode_kecamatan = kec.kode
WHERE s.kode_kecamatan IS NULL;

-- 2. Lima variasi ejaan/spasi/apostrof terverifikasi manual (8 Puskesmas)
UPDATE staging_puskesmas_jatim_2026 SET kode_kecamatan = '35.07.23'
WHERE kode_kabupaten_kota = '35.07' AND kecamatan = 'Karang Ploso' AND kode_kecamatan IS NULL;

UPDATE staging_puskesmas_jatim_2026 SET kode_kecamatan = '35.19.01'
WHERE kode_kabupaten_kota = '35.19' AND kecamatan = 'Kebon Sari' AND kode_kecamatan IS NULL;

UPDATE staging_puskesmas_jatim_2026 SET kode_kecamatan = '35.22.12'
WHERE kode_kabupaten_kota = '35.22' AND kecamatan = 'Sumberejo' AND kode_kecamatan IS NULL;

UPDATE staging_puskesmas_jatim_2026 SET kode_kecamatan = '35.28.06'
WHERE kode_kabupaten_kota = '35.28' AND kecamatan = 'Palenggaan' AND kode_kecamatan IS NULL;

UPDATE staging_puskesmas_jatim_2026 SET kode_kecamatan = '35.29.22'
WHERE kode_kabupaten_kota = '35.29' AND kecamatan = 'Raas' AND kode_kecamatan IS NULL;

COMMIT;
