# Posyandu Mobile

Layar Android mencakup dashboard, data balita dan ibu hamil, pemeriksaan, imunisasi, kalender jadwal, grafik pertumbuhan, profil, dan manajemen akun. Tombol pengelolaan mengikuti peran. Orang tua/wali melihat data anak yang terhubung dan jadwal mendatang.

## REST API v1

Gunakan `Authorization: Bearer <token>` untuk endpoint setelah login. Kirim body dengan `Content-Type: application/json`. URL di tabel mengikuti `/posyandu_mobile/api/v1/index.php`. Untuk perubahan data dengan `PUT`, kirim objek lengkap. Bidang ID pada path merujuk ke data di database uji.

| Endpoint | Akses |
|---|---|
| `POST /login`, `GET /me`, `POST /logout` | Semua peran. Login memakai `username` dan `password`. |
| `GET /dashboard`, `GET /profil`, `PUT /profil/kata-sandi` | Semua peran untuk data sendiri. Perubahan kata sandi memakai `kata_sandi_lama` dan `kata_sandi_baru`, lalu mencabut sesi akun tersebut. |
| `GET /profil/foto?v={versi}`, `PUT/DELETE /profil/foto` | Setiap akun hanya dapat mengakses dan mengubah foto sendiri. Unggah menggunakan `photo_base64`. |
| `GET /branding`, `GET /branding/logo?v={versi}`, `PUT/DELETE /branding` | Identitas dapat dibaca sebelum login. Admin dapat mengubah `app_name`, `developed_by`, `used_by`, dan `logo_base64` dalam satu permintaan. Gunakan `logo_base64: null` atau `DELETE` untuk mengembalikan logo bawaan. |
| `GET /balita`, `GET /balita/{id}` | Daftar petugas mencakup semua balita. Daftar wali hanya memuat anak terhubung. Detail identitas lengkap hanya untuk petugas. |
| `POST /balita`, `PUT/DELETE /balita/{id}` | Admin dan Kader. |
| `GET /balita/{id}/pemeriksaan`, `GET /balita/{id}/pertumbuhan` | Petugas dan wali yang terhubung. Pertumbuhan mencakup data deret waktu dan estimasi median dari kalkulasi aplikasi web. |
| `POST /balita/{id}/pemeriksaan`, `DELETE /balita/{id}/pemeriksaan/{pemeriksaanId}` | Semua petugas dapat mencatat. Hanya Admin dan Kader dapat menghapus. |
| `GET /balita/{id}/imunisasi` | Petugas dan wali yang terhubung. Admin dan Kader juga menerima pilihan jenis imunisasi. |
| `POST /balita/{id}/imunisasi`, `PUT/DELETE /balita/{id}/imunisasi/{riwayatId}` | Admin dan Kader. Pencatatan memakai `jenis_imunisasi_id`, `tanggal_imunisasi`, `status`, dan `catatan` opsional. |
| `GET/POST /jenis-imunisasi`, `GET/PUT/DELETE /jenis-imunisasi/{id}` | Admin. |
| `GET/POST /ibu-hamil`, `GET/PUT/DELETE /ibu-hamil/{id}` | Semua petugas dapat membaca. Admin dan Kader dapat mengubah. |
| `GET/POST /jadwal`, `GET/PUT/DELETE /jadwal/{id}` | Semua petugas dapat membaca. Wali hanya melihat jadwal hari ini dan mendatang. Admin dan Kader dapat mengubah. |
| `GET/POST /pengguna`, `GET/PUT/DELETE /pengguna/{id}` | Admin. Akun wali wajib menyertakan `relasi_balita` berupa daftar objek `{balita_id, hubungan}`. Saat memperbarui akun, hilangkan `password` jika kata sandi tetap sama. |

Laporan pertumbuhan tersedia sebagai JSON. Di layar pertumbuhan, petugas dapat mengekspor laporan PDF dan membukanya lewat menu berbagi Android.

## Menjalankan di lingkungan lokal

1. Jalankan Apache dan MySQL dari XAMPP.
2. Untuk instalasi baru, buat database `db_posyandu_mobile_dev`. Impor `posyandu_app/database/db_posyandu.sql` sebagai skema dan data demo, lalu jalankan migrasi `database/mobile_sessions.sql`, `database/mobile_requests.sql`, `database/mobile_branding.sql`, `database/mobile_branding_identity.sql`, dan `database/mobile_profile_photos.sql` sesuai urutan. Aktifkan ekstensi PHP GD untuk pemrosesan gambar.
3. Pastikan `http://localhost/posyandu_mobile/api/v1/index.php/me` merespons HTTP 401 saat belum login.
4. Sambungkan Android dengan USB debugging atau nyalakan emulator. Jalankan `adb reverse tcp:8080 tcp:80` untuk meneruskan port API Android ke Apache lokal. Jika Apache menggunakan port lain, ganti `tcp:80` dengan port tersebut.
5. Dari folder `mobile`, jalankan `npm ci` dan `npm run android`.

Akun uji petugas adalah `kader` / `admin123`. Untuk melihat hasil anak pertama, gunakan `user_ibu` / `user1234`.

`EXPO_PUBLIC_API_URL` dapat diatur lewat `mobile/.env.local`. Konfigurasi bawaan menggunakan port yang diteruskan oleh ADB. API pada tahap ini hanya menerima koneksi loopback dan memakai database demo lokal.
