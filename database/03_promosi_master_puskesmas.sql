-- OPTIONAL after manual verification of ALL 976 kecamatan mappings, review of
-- staging data/preview, database backup and a development database test.
-- Does not update existing rows, create Posyandu, or assign desa binaan.
-- Existing code conflicts must be examined by the operator.
START TRANSACTION;
INSERT INTO master_puskesmas
 (kode_registrasi,kode_satusehat,nama,kode_kecamatan,kode_desa_lokasi,alamat,jenis_pelayanan,versi_sumber,aktif)
SELECT s.kode_registrasi,NULL,s.nama,s.kode_kecamatan,NULL,s.alamat,s.jenis_pelayanan,s.versi_sumber,1
FROM staging_puskesmas_jatim_2026 s
JOIN master_wilayah w ON w.kode=s.kode_kecamatan AND w.tingkat='kecamatan' AND w.aktif=1 AND w.kode_induk=s.kode_kabupaten_kota
JOIN master_wilayah kab ON kab.kode=w.kode_induk AND kab.tingkat='kabupaten_kota' AND kab.aktif=1 AND kab.kode_induk=s.kode_provinsi
WHERE (SELECT COUNT(*) FROM staging_puskesmas_jatim_2026)=976
 AND NOT EXISTS (
   SELECT 1 FROM staging_puskesmas_jatim_2026 z
   LEFT JOIN master_wilayah zw ON zw.kode=z.kode_kecamatan AND zw.tingkat='kecamatan' AND zw.aktif=1 AND zw.kode_induk=z.kode_kabupaten_kota
   LEFT JOIN master_wilayah zk ON zk.kode=zw.kode_induk AND zk.tingkat='kabupaten_kota' AND zk.aktif=1 AND zk.kode_induk=z.kode_provinsi
   WHERE zw.kode IS NULL OR zk.kode IS NULL
 )
 AND NOT EXISTS (SELECT 1 FROM master_puskesmas m WHERE m.kode_registrasi=s.kode_registrasi);
SELECT ROW_COUNT() AS baru_ditambahkan;
COMMIT;

-- Verify existing and new records against the staging sheet.
SELECT s.kode_registrasi,s.nama AS nama_sumber,m.nama AS nama_master,
 s.kode_kecamatan AS kecamatan_sumber,m.kode_kecamatan AS kecamatan_master
FROM staging_puskesmas_jatim_2026 s
LEFT JOIN master_puskesmas m ON m.kode_registrasi=s.kode_registrasi
WHERE m.id IS NULL OR m.nama<>s.nama OR m.kode_kecamatan<>s.kode_kecamatan;
