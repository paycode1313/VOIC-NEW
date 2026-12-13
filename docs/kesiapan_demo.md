# Checklist Kesiapan Booth

> Struktur repo: `frontend/` (tampilan web), `backend/` (Laravel + `ai_service/`), `mobile/`. Jalankan perintah `php artisan` dan `python ai_service/...` dari folder `backend/`, dan perintah `npm` dari folder `frontend/`.

Di booth, pengunjung **menelpon** salah satu dari tiga teman ngobrol AI (HR Recruiter, Dosen Penguji, Investor) lewat video call santai,
maksimal `VOIC_COACH_MINUTES` menit (bawaan 10). Bukan tes: tidak ada nilai. Setelah menutup telepon, pengunjung mendapat catatan singkat.
Skenario demonya ada di [pitch_deck_innofest.md](pitch_deck_innofest.md#skenario-demo-booth-3-menit).

---

## 1. Kecepatan balasan

Mode yang dipakai di booth: **online** (`VOIC_SPEED_MODE=online`). Ukur di laptop yang akan dibawa:
```bash
php artisan voic:latency --live
```

Hasil uji 10 Des 2026 (laptop i5-8250U, tanpa GPU, Wi-Fi rumah):
- **Groq** (gpt-oss-120b) menjawab dalam ±1 detik. Cadangannya: qwen/qwen3.8-27b, lalu openai/gpt-oss-20b di Groq, lalu
  penguji offline. Cerebras tidak dipakai (`CEREBRAS_API_KEY` sengaja dikosongkan).
- **Suara online (edge-tts)** yang paling lama: 2,7–6 detik per kalimat hari itu. Kalimat-kalimat satu balasan kini disuarakan
  bersamaan, jadi satu balasan (3 kalimat) selesai ±6 detik; kalimat pertama mulai terdengar ±5 detik setelah pengunjung selesai bicara.
  Uji 14 Des (36 kalimat lewat AI service): saat layanan Microsoft lancar, rata-rata 0,7 detik per kalimat (90% di bawah 0,9 detik).
  Kadang ada beberapa menit layanannya macet: kalimat ditunggu paling lama 8 detik (dengan percobaan ulang bersamaan), lalu dibacakan
  suara browser; setelah 3 kalimat gagal berturut-turut, 10 detik berikutnya langsung pakai suara browser. Ini dari sisi Microsoft,
  bukan beban booth (uji satu per satu dan tiga sekaligus hasilnya sama).
- **Kuota gratis Groq: 8.000 token per menit untuk tiap model** (ada tiga model), satu giliran memakai ±2.000 token, jadi
  kira-kira 11 balasan per menit untuk **semua** pengunjung bersama. Kalau satu model penuh, giliran berikutnya langsung pindah ke
  model lain; baru kalau ketiganya penuh, balasan menunggu beberapa detik atau dijawab penguji offline.
  Uji beban 14 Des (Apache, tanpa suara): 6 orang menelpon bersamaan → semua dijawab Groq, kalimat pertama rata-rata 6 detik,
  paling lama 12 detik; 10 orang bersamaan → rata-rata 6 detik, sebagian 13–17 detik. **Supaya balasan tetap cepat, maksimal 3–4 HP
  menelpon bersamaan.** Untuk keramaian lebih besar perlu kuota Groq berbayar (Developer tier).
- **Kuota harian gratis Groq, ini yang paling dulu habis.** gpt-oss-120b hanya **200.000 token per hari**: dengan ±1.900
  token per giliran, itu ±100 giliran, kira-kira **10 telepon sehari**. Diuji 14 Des 2026: setelah sekitar 15 telepon uji,
  kuota hari itu habis dan giliran dijawab model cadangan (qwen/qwen3.8-27b), yang kurang luwes. Kuotanya bergulir 24 jam,
  jadi **jangan banyak uji coba sehari sebelum lomba**. Untuk hari H yang ramai: aktifkan paket berbayar Groq (Developer,
  bayar per pemakaian) di console.groq.com sebelum berangkat, atau siapkan `GROQ_API_KEY` akun kedua. Kalau kuota harian habis,
  panel `/booth` (kotak "15 menit terakhir") dan `php artisan voic:doctor` memberi tahu, lengkap dengan jam kira-kira kuotanya
  kembali. Model yang menjawab tiap giliran tercatat di pesan (`meta.model`).
- **Kamera** menyala sendiri saat telepon dimulai (pengunjung bisa mematikannya). Wajah dibaca di perangkat itu sendiri
  (kontak mata, ekspresi; video tidak dikirim), dan teman ngobrol AI menanggapi kalau pengunjung tampak tegang atau tidak menatap
  layar. Model wajahnya ±6,6 MB lewat tunnel: HP mengunduhnya sejak halaman isi nama, lalu menyimpannya di cache.
- Pengenalan suara: Chrome dan Edge memakai pengenal suara browser; browser lain (Samsung Internet, VivoBrowser, Mi Browser, browser
  di dalam WhatsApp/Instagram) merekam dan dikirim ke Whisper Groq (±2 detik).

Cek semua komponen:
```bash
php artisan voic:doctor
```
- Kalau MySQL belum jalan, `voic:doctor` akan bilang: nyalakan Laragon (Start All).
- Tanpa internet, suara penguji wanita jatuh ke Piper, penguji pria memakai suara bawaan browser.

---

## 2. H-1

- [ ] `git pull`, `composer install` + `php artisan migrate` (di `backend/`), `npm run build` (di `frontend/`)
- [ ] Isi di `.env`:
  - `VOIC_BOOTH_PIN`: **wajib**, tanpa ini panel `/booth` terkunci (sudah diisi 10 Des 2026).
  - `VOIC_PUBLIC_URL`: **biarkan kosong** kalau memakai mode Online. Kalau diisi, nilai ini menggantikan link tunnel.
  - `APP_LOCALE=id`: dengan `en` pesan error (mis. salah kata sandi) muncul dalam bahasa Inggris (laptop booth sudah `id` sejak 14 Des 2026).
- [ ] `jalankan_voic.bat`, pilih **[2] Online**, berjalan sampai halaman `/latihan` terbuka. Skrip ini sendiri menjalankan
      `config:clear`/`config:cache`, migrasi, dan `npm run build` kalau tampilan berubah sejak build terakhir.
- [ ] Link https://....trycloudflare.com muncul di jendela VOIC_TUNNEL dan **otomatis dipakai** QR di `/sambut`, `/booth/papan`,
      dan halaman catatan (linknya berganti tiap kali dinyalakan, jadi jangan disalin ke `.env`).
- [ ] Coba telepon dari HP lewat QR (mikrofon dan kamera HP butuh link https, jadi hanya lewat tunnel): ikuti **bagian 2b**
- [ ] Isi daya laptop, bawa charger dan stop kontak

## 2b. Uji sekali di HP asli

Belum pernah dites di HP sungguhan; laptop hanya bisa meniru HP. Lakukan sekali sebelum acara, dengan laptop di mode **Online**
dan QR dari `/sambut` atau `/booth/papan`. Pakai minimal tiga HP:

- **iPhone, Safari.** Di iPhone semua browser memakai mesin Safari, jadi suara direkam lalu dikirim ke Whisper Groq (±2 detik
  tambahan per giliran).
- **Android, Chrome.** Memakai pengenal suara bawaan Chrome.
- **Android, browser lain**: buka QR lewat kamera WhatsApp/Instagram (browser di dalam aplikasi), atau Samsung Internet.
  Suara juga direkam dan dikirim ke Whisper.

Di tiap HP:

1. Pindai QR. Halaman isi nama terbuka dengan ikon gembok (https). Isi nama, lalu mulai.
2. Browser minta izin **mikrofon** dan **kamera**: pilih Izinkan.
3. Ketuk **Mulai ngobrol**. Sapaan pembuka harus **terdengar**. iPhone: pastikan tombol senyap di samping HP tidak aktif dan volume naik.
4. **Tahan** tombol mic sambil mengucapkan satu kalimat, lalu lepas. Kalimatmu muncul sebagai teks, dan balasan mulai terdengar
   dalam ±6 detik (iPhone/browser lain ±8 detik).
5. Ulangi langkah 4 dua kali lagi: balasannya harus menanggapi isi omonganmu, bukan pertanyaan umum.
6. Kamera: wajah tampil di kotak kecil. Coba menoleh ke samping beberapa detik; teman ngobrol kadang menanggapinya (tidak selalu).
7. Kunci layar 10 detik, buka lagi, lalu bicara sekali lagi. Catat apa yang terjadi (lanjut, macet, atau minta izin lagi).
8. Tekan tombol merah untuk menutup telepon. Catatan muncul; ketuk **Dengar** di salah satu kalimat dan pastikan suaranya keluar.

Catat hasilnya:

| HP / browser | Sapaan terdengar | Tahan-bicara jalan | Kamera tampil | Setelah kunci layar | Dengar jalan | Catatan |
|---|---|---|---|---|---|---|
| iPhone, Safari | | | | | | |
| Android, Chrome | | | | | | |
| Android, browser lain | | | | | | |

Kalau ada yang gagal:
- **Izin mikrofon/kamera ditolak:** iPhone: Pengaturan → Safari → Mikrofon/Kamera → Izinkan; Android: ikon gembok di kolom alamat →
  Izin.
- **Browser di dalam WhatsApp/Instagram tidak bisa memakai mikrofon:** menu ⋯ → "Buka di Chrome/browser". Kalau ini terjadi, tulis
  di papan booth "buka QR lewat aplikasi kamera".
- **Tidak ada suara sama sekali:** volume dan tombol senyap; teks balasan tetap muncul (menu ⋯ → "Tampilkan teks").
- Apa pun yang aneh: screenshot layar HP dan catat HP serta browsernya, supaya bisa diperbaiki.

## 3. Perlengkapan

- [ ] **Headset dengan mikrofon** (minimal 2). Booth pameran bising; mikrofon laptop akan menangkap suara sekitar.
- [ ] Speaker kecil (agar penonton ikut mendengar) atau splitter audio
- [ ] Layar kedua untuk `/sambut` (layar sambut) atau `/booth/papan` (daftar yang sudah nelpon hari ini)
- [ ] HP cadangan sebagai hotspot
- [ ] Flashdisk berisi video demo cadangan dan PDF pitch deck

## 4. Hari H: 10 menit sebelum buka

1. Nyalakan Laragon, jalankan `jalankan_voic.bat`, lalu `php artisan voic:doctor`.
2. Lakukan **satu telepon pemanasan** sampai selesai.
3. Buka `/booth` (masukkan PIN) dan `/sambut` atau `/booth/papan` di layar kedua.
4. Pasang headset, cek volume.

Batas harian: `VOIC_DAILY_CALL_MINUTES` (bawaan 30) menit per akun, atau per browser untuk tamu (HP-HP di satu Wi-Fi dihitung sendiri-sendiri). Laptop booth sendiri (127.0.0.1) tidak dibatasi.

## 5. Jika terjadi masalah

| Masalah | Tindakan cepat |
|---|---|
| Ruangan terlalu bising | Pakai headset; atau buka menu **⋯ → "Ketik saja"** di ruang telepon |
| AI lambat menjawab | Kemungkinan kuota Groq habis; kurangi jumlah orang yang menelpon bersamaan, tunggu satu menit |
| AI mati / error | Aplikasi otomatis memakai cadangan offline, telepon tetap berjalan: tiap lawan bicara tetap pakai gayanya sendiri, menjawab "bisa diulang?", menenangkan yang gugup, dan membantu yang bingung dari kata-katanya sendiri, hanya kurang luwes. Panel `/booth` memerah dan menyebut penyebabnya (kunci kosong, kuota habis, atau suruh cek `voic:doctor`) |
| Suara penguji tidak keluar | Cek volume/headset; teks balasan tetap muncul di layar (menu ⋯ → "Tampilkan teks") |
| QR tidak muncul / HP tidak bisa buka | Cek jendela VOIC_TUNNEL masih jalan (mode Online); kalau tunnel mati, jalankan ulang `jalankan_voic.bat` |
| Laptop hang | Putar video demo cadangan sambil restart |
