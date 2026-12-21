-- Smart Posyandu Multiwilayah — Migration 004: Konsolidasi 3 Role Utama
-- Menyederhanakan role menjadi 3 nilai sistem: 'admin' (Superadmin), 'kader' (Kader Posyandu), 'user' (Masyarakat).
-- Role 'bidan' dimigrasikan menjadi 'kader' dengan atribut profesi profil_petugas.jenis_petugas = 'bidan'.
-- Aman & idempoten: tidak menghapus pengguna maupun data operasional existing.

SET NAMES utf8mb4;

START TRANSACTION;

-- 1. Pastikan seluruh akun 'kader' yang ada memiliki baris profil_petugas
INSERT INTO profil_petugas (user_id, jenis_petugas, izin_tindakan_klinis, aktif)
SELECT u.id, 'kader', 0, 1
FROM users u
WHERE u.role = 'kader'
  AND NOT EXISTS (SELECT 1 FROM profil_petugas pp WHERE pp.user_id = u.id);

-- 2. Pastikan seluruh akun 'bidan' yang ada tercatat sebagai profesi bidan dengan izin klinis
INSERT INTO profil_petugas (user_id, jenis_petugas, izin_tindakan_klinis, aktif)
SELECT u.id, 'bidan', 1, 1
FROM users u
WHERE u.role = 'bidan'
  AND NOT EXISTS (SELECT 1 FROM profil_petugas pp WHERE pp.user_id = u.id);

-- Pastikan jika sudah punya profil_petugas, atribut bidan dipertahankan
UPDATE profil_petugas pp
JOIN users u ON u.id = pp.user_id
SET pp.jenis_petugas = 'bidan', pp.izin_tindakan_klinis = 1
WHERE u.role = 'bidan';

-- 3. Migrasikan users.role 'bidan' -> 'kader'
UPDATE users SET role = 'kader' WHERE role = 'bidan';

COMMIT;

-- 4. Persempit ENUM users.role menjadi tepat 3 role utama (tanpa Admin Puskesmas/Kecamatan/Desa)
ALTER TABLE users
  MODIFY COLUMN role ENUM('admin','kader','user') NOT NULL DEFAULT 'kader';
