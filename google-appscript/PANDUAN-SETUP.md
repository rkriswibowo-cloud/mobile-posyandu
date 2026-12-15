# Uji cadangan pemeriksaan dengan data sintetis

Gunakan API dan database uji yang hanya berisi data sintetis. Siapkan Google Sheet khusus dengan akses terbatas untuk operator pengujian. Mode Google aktif sesudah URL Apps Script dan kunci penandatangan dikonfigurasi.

1. Buat proyek Apps Script dan salin `Code.gs`. Buat kunci acak dengan `openssl rand -hex 32`.
2. Isi Script Properties `POSYANDU_FALLBACK_SPREADSHEET_ID` dengan ID Sheet uji dan `POSYANDU_FALLBACK_SIGNING_KEY` dengan kunci acak. Atur kunci yang sama sebagai variabel lingkungan PHP pada API uji.
3. Jalankan `installRetentionTrigger` dari editor Apps Script dan otorisasi akses spreadsheet. Trigger harian membersihkan entri cadangan yang lebih tua dari tujuh hari.
4. Deploy sebagai Web App dengan **Execute as me** dan **Who has access: Anyone**, jika diizinkan oleh akun uji. Endpoint memerlukan kredensial bertanda tangan yang diterbitkan oleh API kepada akun petugas. Sheet tetap memakai akses terbatas.
5. Isi `EXPO_PUBLIC_API_URL` dengan API uji dan `EXPO_PUBLIC_FALLBACK_URL` dengan URL Web App yang berakhir dengan `/exec` di `mobile/.env.local`. Muat ulang Metro. Simpan kunci penandatangan hanya di API dan Script Properties.
6. Login sebagai kader uji selagi API aktif dan pastikan daftar balita sudah dimuat. Hentikan API uji, catat satu pemeriksaan, lalu cek status penyimpanan di HP dan satu baris terenkripsi di Sheet.
7. Hidupkan API kembali, ketuk **Sinkronkan pemeriksaan**, lalu cek riwayat balita dan pastikan pemeriksaan hanya muncul sekali. Entri Google dihapus setelah server menerima data jika Apps Script dapat dihubungi. Trigger retensi menangani salinan yang tertinggal.

Antrean dapat disimpan di HP walaupun Google tidak dapat dijangkau. Kunci enkripsi disimpan di perangkat dan sinkronisasi hanya dapat membuka cadangan di perangkat itu. Tombol sinkronisasi memeriksa cadangan Google untuk memulihkan antrean bila berkas sementara di perangkat hilang dan kunci masih tersedia. Login baru dan pemulihan sesi setelah aplikasi ditutup tetap memerlukan API utama. Cakupan versi uji adalah tambah pemeriksaan balita.
