# 📱 VOIC Mobile Applications Directory

Direktori ini menampung seluruh implementasi aplikasi klien mobile untuk ekosistem **VOIC (Voice & Optics Intelligent Coach)**. Seluruh aplikasi mobile terhubung secara langsung ke backend REST API Laravel melalui route `/api/v1/...`.

---

## 📂 Struktur Aplikasi Mobile

| Direktori | Platform / Framework | Status | Catatan Penggunaan |
| :--- | :--- | :--- | :--- |
| [`flutter/`](./flutter) | **Flutter (Dart)** | Prototipe | Baru folder `lib/` + `pubspec.yaml` (jalankan `flutter create .` dulu untuk folder android/ios). Kamera hanya pratinjau, ekspresi belum diukur. |
| [`react-native/`](./react-native) | **React Native (Expo)** | Siap Digunakan | Bisa dijalankan instan via **Expo Go** di HP tanpa install Android Studio. Panggilan, suara, hitung mundur 10 menit; kamera hanya pratinjau. |

> **Deteksi ekspresi wajah** (senyum, tegang, kaget, kontak mata) saat ini hanya ada di **website** (MediaPipe di browser, juga di browser HP lewat link https). Di aplikasi native butuh ML Kit / VisionCamera, yang tidak bisa jalan di Expo Go.

---

## 🔗 Integrasi Backend API

Kedua aplikasi mobile mengonsumsi endpoint Laravel Sanctum yang sama:
- **Autentikasi & Registrasi**: `POST /api/v1/auth/login`, `POST /api/v1/auth/register`
- **Daftar Role AI**: `GET /api/v1/roles`
- **Mode (HR, Dosen Penguji, Investor)**: `GET /api/v1/exam/modes`
- **Panggilan** (mesin yang sama dengan web): `POST /api/v1/exam/{mode}/start` (`consent: true`, `session_type: "coach"` untuk panggilan santai seperti di web; tanpa itu: simulasi ujian 3 bagian), `POST /api/v1/exam/{id}/answer` (teks hasil pengenalan suara HP, atau file `audio` untuk Whisper), `POST /api/v1/exam/{id}/finish`, `GET /api/v1/exam/{id}`
- **Batas waktu**: satu panggilan maksimal `limit_seconds` (10 menit); sisa waktunya ada di `remaining_seconds` setiap balasan, dan setelah habis server menutup panggilan (`completed: true`). Per akun ada jatah menit per hari (`VOIC_DAILY_CALL_MINUTES`, default 30): jika habis, `start` membalas **429** dengan `code: "daily_limit"` dan `message` untuk ditampilkan.
- **Riwayat**: `GET /api/v1/practice`, `GET /api/v1/practice/{id}`
- **Status AI** (publik): `GET /api/v1/exam/status`: mesin yang sedang menjawab (cloud, AI lokal, atau penyusun offline)
- **Reaksi singkat penguji**: `GET /api/v1/exam/{id}/backchannels`: klip suara "Hmm…", "Oke, oke." untuk diputar saat peserta selesai bicara
- **Tambahan rapor**: `GET /api/v1/exam/{id}/improvements`: versi jawaban yang lebih kuat (ujian) atau catatan coach (coaching), ditulis setelah rapor muncul (panggil lagi beberapa detik kemudian jika masih kosong)
- **Rekaman jawaban**: `GET /api/v1/exam/{id}/recordings/{messageId}`
- **Nilai balasan penguji**: `POST /api/v1/exam/{id}/messages/{messageId}/rate` (`rating: good|bad`)
- **Hapus data sesi** (transkrip + rekaman): `DELETE /api/v1/exam/{id}`

Catatan setelah panggilan dihitung server dari jawaban asli; aplikasi tidak mengirim skor sendiri. Endpoint lama `/practice/start|message|finish` (dialog template) sudah dihapus.

Untuk panduan cara menjalankan masing-masing aplikasi, silakan buka file README di dalam masing-masing subfolder:
- Panduan Flutter: [`mobile/flutter/README.md`](./flutter/README.md)
- Panduan React Native (Expo): [`mobile/react-native/README.md`](./react-native/README.md)

