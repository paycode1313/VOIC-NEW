# Arsitektur VOIC

VOIC terdiri dari dua layanan yang berjalan di satu laptop (atau dua mesin):

1. **Laravel 13** (`backend/`): halaman web, REST API, autentikasi, alur ujian, penilaian, rapor, kelas, dan penyimpanan data.
2. **Layanan AI Python** (`backend/ai_service/`, FastAPI, port 8001): model AI yang ekosistemnya di Python, yaitu
   faster-whisper (suara → teks), Piper/edge-tts (teks → suara), dan perantara ke Ollama (LLM penguji, Qwen3).

Analisis wajah (MediaPipe) berjalan **di browser peserta**, jadi video kamera tidak pernah dikirim ke server.

```text
┌──────────────────────── Browser / aplikasi mobile ────────────────────────┐
│ Blade + Alpine.js + Tailwind (Vite)    Expo / React Native (mobile/)      │
│ Mikrofon → rekaman jawaban             Kamera → MediaPipe (di perangkat): │
│ Avatar penguji (animasi di browser)    kontak mata, ekspresi, visibilitas │
└───────────────┬───────────────────────────────────┬───────────────────────┘
                │ web: /latihan/...                 │ /api/v1 (token Sanctum)
                ▼                                   ▼
┌──────────────────────────────── Laravel 13 ───────────────────────────────┐
│ Controllers (tipis): Web/*, Api/v1/*                                      │
│ Services/Exam:                                                            │
│   ExamFlowService      alur ujian per bagian, giliran, selesai            │
│   ExaminerService      prompt penguji, panggil model, cadangan bertingkat │
│   SpeakingAnalyzer     skor band 1–9 berbasis aturan                      │
│   ExamReportService    rapor, perbandingan sesi, jawaban terbaik/terlemah │
│   ConversationSignals, ExaminerVoice, ReportRewriter, ExamBlueprint, ...  │
│ Database: MySQL (Laragon: voic_db, test: voic_testing)                    │
│ Scheduler: voic:prune setiap jam (hapus data tamu yang kedaluwarsa)       │
└──────────┬──────────────────────────────────────────────┬─────────────────┘
           │ HTTP (AI_SERVICE_URL)                        │ HTTPS (opsional)
           ▼                                              ▼
┌──────── Layanan AI Python (FastAPI) ────────┐   ┌──── AI cloud ────────────┐
│ POST /stt                  faster-whisper   │   │ Groq (GROQ_API_KEY)      │
│ POST /tts, GET /audio/{f}  Piper / edge-tts │   │ OpenRouter               │
│ POST /exam/respond/stream  → Ollama (Qwen3) │   └──────────────────────────┘
│ GET  /health/ollama, /voice/status          │
└─────────────────────────────────────────────┘
```

---

## Alur satu jawaban peserta

1. Browser mengirim rekaman (atau teks dari pengenal suara browser) beserta ringkasan data kamera ke
   `POST /latihan/sesi/{id}/jawab-stream`.
2. Laravel memeriksa pemilik sesi dan batas permintaan, lalu `ExamFlowService` menyimpan jawaban sebagai `session_messages`.
3. `SpeakingAnalyzer` mengukur jawaban (kecepatan bicara, variasi kosakata, struktur, jeda/keraguan, dan data wajah)
   dan memberi band 1–9. **Skor tidak berasal dari LLM**, sehingga konsisten dan bisa dijelaskan.
4. `ExaminerService` menyusun prompt (peran penguji, ingatan sesi, sinyal percakapan dan kamera) dan memanggil model.
5. Jawaban penguji dikirim kembali **per kalimat** (`response()->stream`, satu objek JSON per baris). Browser memutar
   suara kalimat pertama sementara kalimat berikutnya masih dibuat, jadi jeda yang terasa jauh lebih pendek.

### Cadangan bertingkat (demo tidak boleh macet)

| Urutan | Sumber jawaban penguji | Kapan dipakai |
|---|---|---|
| 1 | Ollama lokal lewat layanan Python | Mode `offline` (bawaan) |
| 2 | Groq / OpenRouter | Mode `online` (`VOIC_SPEED_MODE=online`), atau saat AI lokal tidak menjawab |
| 3 | Kalimat bawaan (`offlineTurn`, `offlineCoach`) | Tidak ada model yang bisa dihubungi |

Suara juga punya cadangan: edge-tts → Piper → suara bawaan browser. Pengenalan suara: Whisper lokal → pengenal suara
browser. Kesiapan semua komponen bisa dicek dengan `php artisan voic:doctor`.

---

## Data

| Tabel | Isi |
|---|---|
| `users` | Akun, profil onboarding, profil belajar AI |
| `ai_roles` | Peran penguji (HR, dosen penguji, investor, ...) |
| `practice_sessions` | Satu sesi ujian/coaching: mode, status, skor, rapor |
| `session_messages` | Giliran tanya-jawab, metrik, rekaman, penilaian per jawaban |
| `classrooms`, `classroom_members` | Kelas dosen/pembimbing dan keanggotaan mahasiswa (dengan persetujuan) |
| `study_attempts`, `study_surveys` | Data uji coba pengguna (untuk evaluasi) |
| `personal_access_tokens` | Token Sanctum untuk aplikasi mobile |

Rincian kolom ada di [schema.md](schema.md), diagram ERD/DFD ada di [diagram/](diagram/).

---

## Keamanan dan privasi

- **Otorisasi per sesi**: hanya pemilik sesi (atau pengunjung booth yang memulainya) yang bisa menjawab, menghapus,
  mendengar rekaman, dan membagikan rapor. Mentor kelas hanya **membaca** rapor mahasiswanya.
- **Signed URL**: link rapor publik dan sertifikat memakai tanda tangan Laravel. Link tidak bisa ditebak dan
  link rapor kedaluwarsa setelah 7 hari.
- **Rate limit** (`throttle`) di setiap endpoint yang mahal atau sensitif (mulai ujian, jawab, daftar akun, PIN booth).
- **Panel booth** dilindungi PIN (`VOIC_BOOTH_PIN`).
- **Privasi**: peserta memberi persetujuan sebelum mulai. Data tamu dihapus otomatis setelah `VOIC_RETENTION_DAYS` hari
  (`voic:prune`), dan video kamera tidak pernah keluar dari perangkat.

---

## API mobile (`/api/v1`)

REST berversi dengan autentikasi token Sanctum: `auth/login`, `auth/register`, `roles`, `exam/modes`,
`exam/{mode}/start`, `exam/{id}/answer`, `exam/{id}/finish`, rapor, rekaman, dan perbaikan jawaban.
Daftar lengkapnya ada di [backend/routes/api.php](../backend/routes/api.php).

---

## Kualitas dan operasional

- **Test**: PHPUnit, Feature + Unit (`php artisan test` di `backend/`), dijalankan GitHub Actions di setiap push ke `main`.
  Layanan Python punya test sendiri di `backend/ai_service/tests/`.
- **Perintah Artisan**:

| Perintah | Fungsi |
|---|---|
| `voic:doctor` | Cek kesiapan Whisper, Piper, Ollama, dan AI cloud |
| `voic:latency --live` | Ukur waktu jawab penguji di laptop ini |
| `voic:prune` | Hapus data tamu kedaluwarsa (terjadwal setiap jam) |
| `voic:study-report` | Ringkasan data uji coba pengguna |
| `voic:compare-models` | Bandingkan kualitas jawaban beberapa model |

- **Menjalankan**: `jalankan_voic.bat` (Windows) menyalakan Laravel dan layanan AI sekaligus.
  Persiapan booth ada di [kesiapan_demo.md](kesiapan_demo.md), deploy ke Render lewat `render-build.sh`.
