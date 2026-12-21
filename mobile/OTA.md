# Pembaruan Smart Posyandu

Jalankan perintah dari folder mobile. APK pertama untuk setiap sumber harus dibangun dengan expo-updates. APK lama tetap memakai konfigurasi lama. Pergantian sumber atau perubahan fingerprint native membutuhkan APK baru.

| Profil build | Sumber | Kanal |
| --- | --- | --- |
| preview | EAS Update | preview |
| production | EAS Update | production |
| selfhosted-preview | Server sendiri | preview |
| selfhosted | Server sendiri | production |

Saat aplikasi dibuka, Android menjalankan versi lokal sambil memeriksa dan mengunduh pembaruan yang kompatibel. Profil → Pengaturan → Pembaruan aplikasi menampilkan status dan menyediakan tombol pemeriksaan manual. Label **Baru** menandai pembaruan yang tersedia. **Siap** berarti pembaruan sudah diunduh dan dapat diterapkan saat proses aplikasi dimulai kembali. Kembali dari latar belakang saja belum tentu memulai proses baru.

## EAS Update

Pastikan akun Expo memiliki akses ke proyek di app.json. Periksa variabel EXPO_PUBLIC_API_URL dan EXPO_PUBLIC_FALLBACK_URL pada environment EAS preview dan production. Samakan dengan nilai di profil build yang sesuai. Publikasi dengan --environment menggunakan environment EAS sehingga nilai dari eas.json saja tidak cukup. Jangan masukkan rahasia ke EXPO_PUBLIC_*.

Bangun dan pasang APK uji terlebih dahulu.

```powershell
npx eas-cli build --platform android --profile preview
```

Setelah ada perubahan JavaScript atau aset yang kompatibel, terbitkan ke kanal uji.

```powershell
npx eas-cli update --platform android --environment preview --channel preview --message "Uji pembaruan Pengaturan"
```

Untuk rilis, gunakan profil production saat build dan gunakan production untuk kanal dan environment saat publikasi. Periksa pemetaan kanal ke branch EAS sebelum menerbitkan. Push GitHub saja tidak menerbitkan pembaruan.

## Server sendiri

Sediakan endpoint manifest HTTPS yang menerapkan [Expo Updates protocol v1](https://docs.expo.dev/technical-specs/expo-updates-1/). Contoh implementasi tersedia di [repositori Expo](https://github.com/expo/custom-expo-updates-server). REST API Posyandu tetap terpisah.

Atur OTA_SELF_HOSTED_URL di environment EAS preview dan production sebagai variabel yang dapat dibaca saat evaluasi konfigurasi. Untuk evaluasi lokal, isi juga melalui PowerShell dengan alamat sebenarnya. Jangan simpan token dalam URL.

```powershell
$env:OTA_SELF_HOSTED_URL = Read-Host "URL HTTPS manifest OTA"
npx eas-cli build --platform android --profile selfhosted-preview
```

Gunakan profil selfhosted untuk rilis. Server harus memilah manifest berdasarkan expo-platform, expo-runtime-version dan expo-channel-name. Pastikan Cloudflare meneruskan header ini dan tidak mencampur cache manifest antar kanal atau runtime. Batasi akses publik untuk mengunggah rilis dan gunakan penandatanganan pembaruan sebelum produksi.

Saat menyiapkan ekspor uji, gunakan konfigurasi dan variabel publik yang sama dengan APK target.

```powershell
$env:OTA_PROVIDER = 'self-hosted'
$env:OTA_CHANNEL = 'preview'
npx expo export --platform android --output-dir dist
Remove-Item Env:OTA_PROVIDER, Env:OTA_CHANNEL
```

Publikasikan bundle, aset, dan manifest sesuai mekanisme server sendiri. Ekspor lokal saja tidak mendistribusikan rilis. Gunakan fingerprint APK target yang cocok dengan hasil build native. Jangan memaksa update lintas runtime.

## Verifikasi

1. Pasang APK preview. Buka aplikasi tanpa jaringan dan pastikan splash tidak menunggu server OTA.
2. Terbitkan perubahan teks kecil hanya ke preview. Periksa status di Pengaturan, lalu tunggu label Siap.
3. Pastikan dashboard tidak menampilkan notifikasi dan formulir tidak ditutup otomatis.
4. Tutup aplikasi sepenuhnya dan buka kembali. Periksa perubahan teks serta pastikan APK produksi tidak ikut menerima rilis preview.
5. Ulangi untuk sumber kedua setelah server tersedia. Expo Go hanya bisa dipakai untuk memeriksa tata letak.
