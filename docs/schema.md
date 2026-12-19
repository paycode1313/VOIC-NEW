# Skema Database VOIC

Database: **MySQL `voic_db`** (Laragon). Semua tabel dibuat oleh migrasi di `backend/database/migrations`
(`php artisan migrate`). Test memakai database terpisah `voic_testing`.

Gambar ERD: [`diagram/erd.png`](diagram/erd.png).

## Ringkasan relasi

```
users 1 ──< practice_sessions >── 1 ai_roles
                 │ 1
                 ├──< session_messages        (isi percakapan, giliran demi giliran)
                 ├──1 study_attempts          (data uji coba anonim, opsional)
                 └──< study_surveys           (kuesioner uji coba, opsional)

users 1 ──< classrooms (pemilik)    classrooms 1 ──< classroom_members >── 1 users (mahasiswa)
```

---

## Tabel inti

### `users`: akun pengguna
| Kolom | Tipe | Keterangan |
|---|---|---|
| `id` | bigint | kunci utama |
| `name`, `email` (unik), `password` | string | data akun; password di-hash |
| `email_verified_at` | timestamp, null | kapan email diverifikasi |
| `has_completed_onboarding` | boolean | sudah mengisi panduan awal atau belum |
| `onboarding_goal`, `onboarding_experience` | string, null | jawaban panduan awal (tujuan, pengalaman) |
| `ai_learning_profile` | JSON, null | gaya obrolan dari jawaban onboarding (mis. lebih sabar, lebih menantang) |
| `remember_token`, `created_at`, `updated_at` | | bawaan Laravel |

### `ai_roles`: karakter lawan bicara
HR Recruiter, Dosen Penguji, dan Investor (diisi oleh `AiRoleSeeder`). Perilaku obrolan yang sebenarnya diatur di
`backend/config/exam.php`; tabel ini menyimpan identitas karakter untuk sesi dan API.
| Kolom | Tipe | Keterangan |
|---|---|---|
| `id` | bigint | kunci utama |
| `name` | string | nama tampilan |
| `role_type` | string, index | `hrd`, `dosen_penguji`, atau `investor` |
| `avatar` | string, null | path foto |
| `description`, `system_prompt` | text | ringkasan peran dan instruksi dasar |
| `personality_traits` | JSON, null | sifat, mis. `["kritis", "metodologis"]` |
| `voice_id` | string, null | suara TTS |
| `difficulty_level` | string | `Mudah` / `Sedang` / `Sulit` |
| `is_active` | boolean | tampil atau tidak |

### `practice_sessions`: satu telepon latihan
| Kolom | Tipe | Keterangan |
|---|---|---|
| `id` | bigint | kunci utama |
| `user_id` | FK `users`, null | kosong untuk tamu booth (tanpa akun); terhapus bersama akunnya |
| `ai_role_id` | FK `ai_roles`, null | lawan bicara |
| `scenario_type` | string | nama skenario, mis. "Wawancara Kerja" |
| `exam_mode` | string, null, index | `wawancara`, `sidang`, atau `pitching` |
| `duration_seconds` | int | lama telepon |
| `face_score`, `voice_score`, `overall_score` | decimal(5,2) | skor dari mode ujian lama (API); telepon di web tidak memberi nilai |
| `ai_conclusion` | text, null | kesimpulan singkat |
| `feedback_notes` | JSON, null | catatan setelah telepon (`coach_report`), rapor mode ujian (`exam_report`), nama tamu, kampus, kode uji coba, bahan konteks |
| `exam_state` | JSON, null | status obrolan yang sedang berjalan: `phase`, `language`, `topic`, `session_type`, dst |

### `session_messages`: isi percakapan
| Kolom | Tipe | Keterangan |
|---|---|---|
| `id` | bigint | kunci utama |
| `practice_session_id` | FK `practice_sessions` | terhapus bersama sesinya |
| `sender` | string | `user`, `ai`, atau `system` |
| `exam_part` | tinyint, null | bagian ujian (hanya mode ujian lama) |
| `message` | text | kalimat yang diucapkan |
| `audio_url` | string, null | rekaman / suara TTS |
| `facial_status` | JSON, null | kontak mata dan ekspresi saat kalimat diucapkan |
| `meta` | JSON, null | data per giliran: pertanyaan, durasi bicara, jenis, waktu respon AI (`latency`), prompt |
| `timestamp_seconds` | int | detik ke berapa dalam telepon |

---

## Kelas (dosen dan mahasiswa)

### `classrooms`
| Kolom | Tipe | Keterangan |
|---|---|---|
| `id` | bigint | kunci utama |
| `owner_id` | FK `users` | dosen / pembimbing pembuat kelas |
| `name` | string(80) | nama kelas |
| `join_code` | string(8), unik | kode untuk bergabung (juga lewat QR) |

### `classroom_members`
| Kolom | Tipe | Keterangan |
|---|---|---|
| `classroom_id` | FK `classrooms` | kelas |
| `user_id` | FK `users` | mahasiswa yang bergabung |

---

## Uji coba pengguna (anonim)

Data untuk bukti ke juri: tanpa nama dan tanpa transkrip, dan tidak ikut terhapus saat data tamu dibersihkan.
Lihat [`uji_coba_pengguna.md`](uji_coba_pengguna.md) dan perintah `voic:study-links` / `voic:study-report`.

### `study_attempts`: satu telepon dari peserta uji coba
| Kolom | Tipe | Keterangan |
|---|---|---|
| `code` | string(20), index | kode peserta, mis. `P01` |
| `practice_session_id` | FK `practice_sessions`, null, unik | sesi asalnya (kosong setelah sesi dihapus) |
| `mode`, `language` | string | skenario dan bahasa |
| `overall_band`, `criteria` | decimal / JSON, null | nilai mode ujian lama; kosong untuk telepon |
| `answers`, `speaking_seconds` | int | jumlah jawaban dan lama bicara |
| `fillers_per_minute`, `average_wpm`, `eye_contact` | decimal / int, null | kata pengisi per menit, tempo, kontak mata |

### `study_surveys`: kuesioner setelah beberapa kali latihan
| Kolom | Tipe | Keterangan |
|---|---|---|
| `code` | string(20), unik | kode peserta |
| `practice_session_id` | FK `practice_sessions`, null | sesi saat mengisi |
| `answers` | JSON | skala setuju per pernyataan: `confidence`, `coherent`, `realistic`, `feedback`, `speed`, `recommend` (`UserStudy::QUESTIONS`) |
| `comment` | text, null | komentar bebas |

---

## Tabel bawaan Laravel

`sessions` (login web), `password_reset_tokens`, `personal_access_tokens` (token API aplikasi HP, Sanctum),
`cache`, `cache_locks`, `jobs`, `job_batches`, `failed_jobs`, dan `migrations`.
