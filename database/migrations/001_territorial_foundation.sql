-- Smart Posyandu Multiwilayah — Migration 001: Territorial Foundation
-- Kompatibel dengan MariaDB 10.4+ / MySQL 8+ (InnoDB, utf8mb4_unicode_ci)
-- Aman dan idempoten: hanya CREATE TABLE IF NOT EXISTS.
-- TIDAK ADA DROP, DELETE, TRUNCATE, atau perubahan tabel operasional existing.

SET NAMES utf8mb4;

-- 1. Master Wilayah Indonesia (format kode bertitik Kemendagri, disimpan internal)
CREATE TABLE IF NOT EXISTS master_wilayah (
  kode VARCHAR(16) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  kode_induk VARCHAR(16) CHARACTER SET ascii COLLATE ascii_bin NULL,
  tingkat ENUM('provinsi','kabupaten_kota','kecamatan','desa_kelurahan') NOT NULL,
  nama VARCHAR(160) NOT NULL,
  aktif TINYINT(1) NOT NULL DEFAULT 1,
  versi_sumber VARCHAR(100) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (kode),
  KEY idx_wilayah_induk_tingkat (kode_induk, tingkat, aktif),
  KEY idx_wilayah_tingkat_nama (tingkat, nama),
  CONSTRAINT fk_master_wilayah_induk
    FOREIGN KEY (kode_induk) REFERENCES master_wilayah (kode)
    ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Master Puskesmas (sesuai kolom 03_promosi_master_puskesmas.sql & KMK 1206/2026)
CREATE TABLE IF NOT EXISTS master_puskesmas (
  id INT(11) NOT NULL AUTO_INCREMENT,
  kode_registrasi VARCHAR(32) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  kode_satusehat VARCHAR(64) CHARACTER SET ascii COLLATE ascii_bin NULL,
  nama VARCHAR(160) NOT NULL,
  kode_kecamatan VARCHAR(16) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  kode_desa_lokasi VARCHAR(16) CHARACTER SET ascii COLLATE ascii_bin NULL,
  alamat TEXT NULL,
  jenis_pelayanan ENUM('rawat_inap','non_rawat_inap') NOT NULL,
  versi_sumber VARCHAR(100) NULL,
  aktif TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_puskesmas_kode_registrasi (kode_registrasi),
  UNIQUE KEY uq_puskesmas_kode_satusehat (kode_satusehat),
  KEY idx_puskesmas_kecamatan (kode_kecamatan, aktif),
  KEY idx_puskesmas_nama (nama),
  CONSTRAINT fk_puskesmas_kecamatan
    FOREIGN KEY (kode_kecamatan) REFERENCES master_wilayah (kode)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_puskesmas_desa_lokasi
    FOREIGN KEY (kode_desa_lokasi) REFERENCES master_wilayah (kode)
    ON UPDATE CASCADE ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Pemetaan Desa Binaan Puskesmas (dikelola Superadmin berdasarkan data resmi terverifikasi)
-- Tidak mengasumsikan seluruh desa dalam 1 kecamatan berada pada 1 Puskesmas.
CREATE TABLE IF NOT EXISTS puskesmas_wilayah_binaan (
  id INT(11) NOT NULL AUTO_INCREMENT,
  puskesmas_id INT(11) NOT NULL,
  kode_desa VARCHAR(16) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  aktif TINYINT(1) NOT NULL DEFAULT 1,
  status_verifikasi ENUM('terverifikasi','menunggu_verifikasi','nonaktif') NOT NULL DEFAULT 'terverifikasi',
  catatan TEXT NULL,
  verified_by INT(11) NULL,
  verified_at TIMESTAMP NULL DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_binaan_puskesmas_desa (puskesmas_id, kode_desa),
  KEY idx_binaan_desa (kode_desa, aktif),
  CONSTRAINT fk_binaan_puskesmas
    FOREIGN KEY (puskesmas_id) REFERENCES master_puskesmas (id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_binaan_desa
    FOREIGN KEY (kode_desa) REFERENCES master_wilayah (kode)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_binaan_verified_by
    FOREIGN KEY (verified_by) REFERENCES users (id)
    ON UPDATE CASCADE ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. Master Posyandu (setiap desa dapat memiliki satu atau beberapa Posyandu)
CREATE TABLE IF NOT EXISTS master_posyandu (
  id INT(11) NOT NULL AUTO_INCREMENT,
  kode_posyandu VARCHAR(40) CHARACTER SET ascii COLLATE ascii_bin NULL,
  nama VARCHAR(160) NOT NULL,
  kode_desa VARCHAR(16) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  puskesmas_id INT(11) NOT NULL,
  alamat TEXT NULL,
  rt VARCHAR(10) NULL,
  rw VARCHAR(10) NULL,
  aktif TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_posyandu_kode (kode_posyandu),
  KEY idx_posyandu_desa (kode_desa, aktif),
  KEY idx_posyandu_puskesmas (puskesmas_id, aktif),
  CONSTRAINT fk_posyandu_desa
    FOREIGN KEY (kode_desa) REFERENCES master_wilayah (kode)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_posyandu_puskesmas
    FOREIGN KEY (puskesmas_id) REFERENCES master_puskesmas (id)
    ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. Profil Petugas (membedakan profesi Kader / Bidan / Nakes Desa dalam 1 role sistem)
CREATE TABLE IF NOT EXISTS profil_petugas (
  id INT(11) NOT NULL AUTO_INCREMENT,
  user_id INT(11) NOT NULL,
  jenis_petugas ENUM('kader','bidan','nakes_desa') NOT NULL DEFAULT 'kader',
  nomor_str VARCHAR(64) NULL,
  nomor_sip VARCHAR(64) NULL,
  izin_tindakan_klinis TINYINT(1) NOT NULL DEFAULT 0,
  aktif TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_profil_petugas_user (user_id),
  KEY idx_profil_petugas_jenis (jenis_petugas, aktif),
  CONSTRAINT fk_profil_petugas_user
    FOREIGN KEY (user_id) REFERENCES users (id)
    ON UPDATE CASCADE ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. Penugasan Petugas (Territory-Based & Assignment-Based Access Control)
CREATE TABLE IF NOT EXISTS penugasan_petugas (
  id INT(11) NOT NULL AUTO_INCREMENT,
  user_id INT(11) NOT NULL,
  puskesmas_id INT(11) NULL,
  kode_desa VARCHAR(16) CHARACTER SET ascii COLLATE ascii_bin NULL,
  posyandu_id INT(11) NULL,
  jenis_cakupan ENUM('desa','posyandu') NOT NULL DEFAULT 'posyandu',
  tanggal_mulai DATE NOT NULL,
  tanggal_selesai DATE NULL,
  aktif TINYINT(1) NOT NULL DEFAULT 1,
  ditetapkan_oleh INT(11) NULL,
  catatan TEXT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_penugasan_user_aktif (user_id, aktif, tanggal_mulai, tanggal_selesai),
  KEY idx_penugasan_desa (kode_desa, aktif),
  KEY idx_penugasan_posyandu (posyandu_id, aktif),
  KEY idx_penugasan_puskesmas (puskesmas_id, aktif),
  CONSTRAINT fk_penugasan_user
    FOREIGN KEY (user_id) REFERENCES users (id)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT fk_penugasan_puskesmas
    FOREIGN KEY (puskesmas_id) REFERENCES master_puskesmas (id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_penugasan_desa
    FOREIGN KEY (kode_desa) REFERENCES master_wilayah (kode)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_penugasan_posyandu
    FOREIGN KEY (posyandu_id) REFERENCES master_posyandu (id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_penugasan_ditetapkan_oleh
    FOREIGN KEY (ditetapkan_oleh) REFERENCES users (id)
    ON UPDATE CASCADE ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 7. Relasi Akun Masyarakat ke Profil Ibu Hamil
CREATE TABLE IF NOT EXISTS user_ibu_hamil (
  id INT(11) NOT NULL AUTO_INCREMENT,
  user_id INT(11) NOT NULL,
  ibu_hamil_id INT(11) NOT NULL,
  status_verifikasi ENUM('menunggu','terverifikasi','ditolak') NOT NULL DEFAULT 'menunggu',
  verified_by INT(11) NULL,
  verified_at TIMESTAMP NULL DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_user_ibu_hamil (user_id, ibu_hamil_id),
  KEY idx_user_ibu_hamil_status (user_id, status_verifikasi),
  CONSTRAINT fk_user_ibu_hamil_user
    FOREIGN KEY (user_id) REFERENCES users (id)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT fk_user_ibu_hamil_profil
    FOREIGN KEY (ibu_hamil_id) REFERENCES ibu_hamil (id)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT fk_user_ibu_hamil_verified_by
    FOREIGN KEY (verified_by) REFERENCES users (id)
    ON UPDATE CASCADE ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 8. Audit Log Sistem
CREATE TABLE IF NOT EXISTS audit_log (
  id BIGINT(20) UNSIGNED NOT NULL AUTO_INCREMENT,
  actor_user_id INT(11) NULL,
  aksi VARCHAR(80) NOT NULL,
  entitas VARCHAR(80) NOT NULL,
  entitas_id VARCHAR(64) NULL,
  ringkasan VARCHAR(255) NOT NULL,
  metadata_json LONGTEXT NULL,
  ip_address VARCHAR(45) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_audit_actor (actor_user_id, created_at),
  KEY idx_audit_entitas (entitas, entitas_id),
  KEY idx_audit_created (created_at),
  CONSTRAINT fk_audit_actor
    FOREIGN KEY (actor_user_id) REFERENCES users (id)
    ON UPDATE CASCADE ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
