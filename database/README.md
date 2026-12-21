# Smart Posyandu — Master Puskesmas Provinsi Jawa Timur

## Sumber
Keputusan Menteri Kesehatan Republik Indonesia Nomor HK.01.07/MENKES/1206/2026 tentang Data Pusat Kesehatan Masyarakat Teregistrasi Semester I Tahun 2026 (PDF yang pengguna unggah). Rekap provinsi/kabupaten-kota halaman 19; daftar individual halaman 212–245, nomor urut 4900–5875. Kolom KODE dari PDF disimpan sebagai string `kode_registrasi` untuk kompatibilitas skema proyek. Dokumen menyebut kolom ini KODE; jangan menganggap identitas SATUSEHAT yang berbeda telah diverifikasi. `kode_satusehat` tetap NULL sampai hubungan tersebut dikonfirmasi.

## Isi paket
- puskesmas_jawa_timur.csv: 976 baris, UTF-8 BOM agar mudah dibuka di Excel; kode ditulis sebagai teks di CSV, pilih tipe Text saat impor Excel agar tidak kehilangan format.
- puskesmas_jawa_timur.json: array objek, kode berupa string. `kode_kecamatan` null karena kode kecamatan tidak diberikan di PDF.
- puskesmas_jawa_timur.sql: seeder MySQL/MariaDB untuk staging_puskesmas_jatim_2026; dapat diimpor sebelum master wilayah, tidak menimpa record yang sudah ada, tidak mengubah tabel operasional.
- 02_preview_mapping_kecamatan.sql: query kandidat pencocokan berdasarkan nama kecamatan dan kode kabupaten/kota; juga audit hubungan induk. Bukan pemetaan otomatis.
- 03_promosi_master_puskesmas.sql: opsional, hanya menambah master_puskesmas setelah seluruh 976 mapping kecamatan terisi dan relasi wilayah valid; tidak mengubah data master yang sudah ada. Harus ditinjau dahulu dan diuji pada database pengembangan.
- rekap_kabupaten_kota.csv: 38 kabupaten/kota, perbandingan dengan rekap resmi.
- validasi_data.json dan catatan_koreksi_ekstraksi.json: hasil pengecekan dan audit delapan alamat yang melampaui batas sel dalam PDF.

## Validasi
976 kode unik dan 976 nomor sumber berurutan; seluruh 38 kabupaten/kota cocok dengan rekap resmi per jenis pelayanan (655 rawat inap; 321 nonrawat inap). Semua provinsi Jawa Timur. Kolom kecamatan mempertahankan ejaan sumber; kombinasi nama kecamatan dan kabupaten bukan pengganti kode resmi. Delapan alamat yang melewati batas kolom dibetulkan menggunakan isi baris PDF, tidak ditambah dengan data eksternal. Nama, alamat, klasifikasi wilayah kerja, kemampuan pelayanan mengikuti dokumen. Kode provinsi 35 dan kode kabupaten/kota (format bertitik) diperoleh dari halaman 19.

## Integrasi ke rkriswibowo-cloud/mobile-posyandu
1. Salin dataset ke folder `database/seeds/` proyek. Jangan menjalankan SQL produksi langsung.
2. Pada salinan database pengembangan, gunakan migration `001_territorial_foundation.sql` dari paket Territorial Upgrade sebelumnya bila belum dibuat. Siapkan master_wilayah dari sumber Kemendagri terverifikasi.
3. Jalankan `puskesmas_jawa_timur.sql` untuk mengimpor 976 data ke staging. Seeder bisa dijalankan sebelum langkah 2 jika diperlukan.
4. Jalankan `02_preview_mapping_kecamatan.sql`, periksa semua kandidat dan verifikasi manual terhadap master wilayah. Setelah verifikasi, isi staging.kode_kecamatan dengan kode resmi yang cocok di kabupaten/kota yang tepat. Jangan menebak apabila ada nama yang berbeda atau ambigu. Simpan hasil tinjauan.
5. Jalankan audit yang ada di 02 sampai nihil; dengan backup dan pengujian, jalankan opsional 03 untuk memasukkan data baru ke master_puskesmas. Data yang sudah ada tidak diperbarui otomatis. Jika kode duplikat beda isi, tinjau perubahan secara terpisah.
6. Superadmin mengelola data master dan memetakan desa binaan berdasarkan data wilayah kerja yang diverifikasi oleh Puskesmas/Dinkes. Jangan menyimpulkan seluruh desa kecamatan merupakan binaan salah satu Puskesmas. Contoh Wringinanom, Gresik: Wringinanom (1000093863) dan Kesamben Kulon (1000093930) masing-masing punya mapping pelayanan.
7. Terapkan scope penugasan petugas di backend sesuai rencana sebelumnya, bukan berdasarkan nama kecamatan atau pilihan dropdown saja.

## Batasan
File distribusi mencakup hanya Jawa Timur, bukan daftar desa binaan, Posyandu, koordinat, atau kode kecamatan lengkap. Kabupaten/kota merupakan kode terverifikasi dari rekap PDF; kode kecamatan dan kode desa belum terverifikasi. Seeder SQL divalidasi struktur, jumlah, isi dan konsistensi lintas format; belum dijalankan pada MySQL/MariaDB produksi atau pengembangan. PDF tetap menjadi sumber kebenaran data, bukan hasil pencocokan otomatis.
