-- Smart Posyandu Multiwilayah — Migration 002: Kolom Wilayah Opsional pada Tabel Operasional
-- Menambahkan kolom nullable agar data existing tetap utuh tanpa downtime/reset.
-- Aman dijalankan ulang di MariaDB 10.4+ (menggunakan IF NOT EXISTS untuk ADD COLUMN / INDEX).
-- Catatan: Perubahan ENUM users.role (migrasi bidan -> kader) dijalankan pada Fase 3 setelah backend & UI siap.

SET NAMES utf8mb4;

-- balita: atribusi domisili/wilayah pelayanan (nullable sampai diverifikasi)
ALTER TABLE balita
  ADD COLUMN IF NOT EXISTS kode_desa VARCHAR(16) CHARACTER SET ascii COLLATE ascii_bin NULL AFTER alamat,
  ADD COLUMN IF NOT EXISTS puskesmas_id INT(11) NULL AFTER kode_desa,
  ADD COLUMN IF NOT EXISTS posyandu_id INT(11) NULL AFTER puskesmas_id,
  ADD INDEX IF NOT EXISTS idx_balita_wilayah (kode_desa, posyandu_id, puskesmas_id);

-- ibu_hamil: atribusi domisili/wilayah pelayanan (nullable sampai diverifikasi)
ALTER TABLE ibu_hamil
  ADD COLUMN IF NOT EXISTS kode_desa VARCHAR(16) CHARACTER SET ascii COLLATE ascii_bin NULL AFTER alamat,
  ADD COLUMN IF NOT EXISTS puskesmas_id INT(11) NULL AFTER kode_desa,
  ADD COLUMN IF NOT EXISTS posyandu_id INT(11) NULL AFTER puskesmas_id,
  ADD INDEX IF NOT EXISTS idx_ibu_hamil_wilayah (kode_desa, posyandu_id, puskesmas_id);

-- jadwal_posyandu: pengikatan jadwal ke desa/posyandu/puskesmas (nullable untuk data lama)
ALTER TABLE jadwal_posyandu
  ADD COLUMN IF NOT EXISTS kode_desa VARCHAR(16) CHARACTER SET ascii COLLATE ascii_bin NULL AFTER lokasi,
  ADD COLUMN IF NOT EXISTS puskesmas_id INT(11) NULL AFTER kode_desa,
  ADD COLUMN IF NOT EXISTS posyandu_id INT(11) NULL AFTER puskesmas_id,
  ADD INDEX IF NOT EXISTS idx_jadwal_wilayah (kode_desa, posyandu_id, tanggal);

-- pemeriksaan_balita: rekam jejak lokasi pelayanan saat pemeriksaan dilakukan
-- (mempertahankan riwayat saat peserta pindah domisili/Posyandu)
ALTER TABLE pemeriksaan_balita
  ADD COLUMN IF NOT EXISTS posyandu_id INT(11) NULL AFTER balita_id,
  ADD COLUMN IF NOT EXISTS puskesmas_id INT(11) NULL AFTER posyandu_id,
  ADD COLUMN IF NOT EXISTS petugas_user_id INT(11) NULL AFTER puskesmas_id,
  ADD INDEX IF NOT EXISTS idx_pemeriksaan_wilayah (posyandu_id, puskesmas_id);

-- riwayat_imunisasi: rekam jejak lokasi pelayanan & petugas saat imunisasi dilakukan
ALTER TABLE riwayat_imunisasi
  ADD COLUMN IF NOT EXISTS posyandu_id INT(11) NULL AFTER jenis_imunisasi_id,
  ADD COLUMN IF NOT EXISTS puskesmas_id INT(11) NULL AFTER posyandu_id,
  ADD COLUMN IF NOT EXISTS petugas_user_id INT(11) NULL AFTER puskesmas_id,
  ADD INDEX IF NOT EXISTS idx_imunisasi_wilayah (posyandu_id, puskesmas_id);
