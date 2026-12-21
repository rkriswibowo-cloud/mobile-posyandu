-- Read-only: run AFTER 001_territorial_foundation.sql, verified master_wilayah seed,
-- and puskesmas_jawa_timur.sql in development.
-- Dotted codes follow master_wilayah format agreed in the implementation plan.
-- A candidate is NOT an authorization to map service areas.
SELECT s.kode_kabupaten_kota, s.kabupaten_kota, s.kecamatan,
       COUNT(DISTINCT s.kode_registrasi) AS jumlah_puskesmas,
       COUNT(DISTINCT w.kode) AS jumlah_kandidat,
       GROUP_CONCAT(DISTINCT CONCAT(w.kode,' : ',w.nama) ORDER BY w.kode SEPARATOR '; ') AS kandidat
FROM staging_puskesmas_jatim_2026 s
LEFT JOIN master_wilayah kab
 ON kab.kode=s.kode_kabupaten_kota AND kab.tingkat='kabupaten_kota' AND kab.aktif=1
LEFT JOIN master_wilayah w
 ON w.kode_induk=kab.kode AND w.tingkat='kecamatan' AND w.aktif=1
 AND LOWER(TRIM(w.nama))=LOWER(TRIM(s.kecamatan))
GROUP BY s.kode_kabupaten_kota,s.kabupaten_kota,s.kecamatan
ORDER BY s.kode_kabupaten_kota,s.kecamatan;

-- Admin reviews unique and ambiguous candidates, then sets a verified code in
-- staging_puskesmas_jatim_2026.kode_kecamatan. Do not execute guessed updates.
-- The following read-only audit must return no rows before promoting the seed.
SELECT s.kode_registrasi,s.nama,s.kabupaten_kota,s.kecamatan,s.kode_kecamatan
FROM staging_puskesmas_jatim_2026 s
LEFT JOIN master_wilayah w ON w.kode=s.kode_kecamatan AND w.tingkat='kecamatan'
 AND w.aktif=1 AND w.kode_induk=s.kode_kabupaten_kota
LEFT JOIN master_wilayah kab ON kab.kode=w.kode_induk AND kab.tingkat='kabupaten_kota'
 AND kab.aktif=1 AND kab.kode_induk=s.kode_provinsi
WHERE w.kode IS NULL OR kab.kode IS NULL;
