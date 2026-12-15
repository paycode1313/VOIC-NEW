# Pitch Deck VOIC — Innofest 2026

> **Produk:** VOIC (Voice & Optics Intelligent Coach)
> **Satu kalimat:** Teman ngobrol AI untuk latihan ngomong: video call santai dengan HR, dosen penguji, atau investor, sebelum
> menghadapi yang sungguhan. Bukan tes, tanpa nilai.
> **Kategori:** ICT / Teknologi Pendidikan

Bagian bertanda **[ISI]** wajib diisi tim dengan data asli sebelum lomba. Jangan presentasikan angka yang belum ada sumbernya.
Diperbarui 14 Des 2026 mengikuti aplikasi sekarang (sejak 2 Des VOIC adalah **telepon**, bukan simulasi ujian dengan skor).

---

## Slide 1 — Judul

**VOIC: Latihan ngomong sambil nelpon, sebelum ketemu yang sungguhan.**
Logo, nama tim, kampus, kategori lomba.

---

## Slide 2 — Masalah

- Wawancara kerja, sidang skripsi, dan pitching ditentukan oleh **cara ngomong**, bukan hanya isi. Yang bikin gagal sering
  bukan kurang materi, tapi grogi, "eh… anu…", dan bingung merangkai kalimat saat ditanya balik.
- Latihan yang tersedia: **ngomong sendiri di depan cermin** atau **minta tolong teman**. Teman jarang bertanya balik seperti
  HR atau dosen, dan malu kalau harus mengulang berkali-kali.
- Coaching profesional mahal dan tidak bisa dipakai jam 11 malam sebelum wawancara.
- Simulasi yang memberi **nilai** malah menambah tekanan: latihannya terasa seperti ujian lagi.
- **[ISI]** Satu data pendukung yang bersumber jelas, misalnya hasil survei tim ke N mahasiswa ("X% paling cemas saat
  sidang/wawancara, Y% belum pernah latihan ngomong dengan orang lain"). Tulis sumbernya di slide.

---

## Slide 3 — Solusi: VOIC

Pengguna **menelpon** salah satu dari tiga lawan bicara AI, dengan suara dan video, maksimal 10 menit:

| Lawan bicara | Gaya | Yang dilatih |
|---|---|---|
| HR Recruiter | Hangat, ceria, penasaran sama ceritamu | Perkenalan diri, cerita pengalaman, pertanyaan sulit (kelemahan, gaji) |
| Dosen Penguji | Tenang, berwibawa, tidak menjatuhkan | Menjelaskan penelitian, metode, sampel, keterbatasan |
| Investor | Muda, cepat, blak-blakan soal angka | Masalah & solusi, traksi, unit economics, permintaan dana |

- **Bukan tes, tanpa nilai.** Rasanya seperti ngobrol, latihannya terjadi sambil jalan.
- **Bahasa campur ala anak Jakarta** ("Honestly, impact-nya ke user kelihatan nggak sih?"), atau sepenuhnya bahasa Inggris.
- Bisa dicoba **tanpa akun**, langsung dari HP lewat QR.

---

## Slide 4 — Kenapa terasa seperti ngobrol dengan orang sungguhan

- **Menanggapi omonganmu, bukan membaca daftar pertanyaan.** Menyebut detail yang kamu ucapkan (alat, angka, nama tempat), lalu
  bertanya satu hal yang bikin penasaran.
- **Tetap dalam peran.** Ditanya "kakak udah berapa lama jadi HR?" atau "gaji fresh graduate berapa sih?", dia menjawab sebagai HR,
  tidak pernah mengaku AI.
- **Membantu saat buntu.** Bilang "bingung jelasinnya" atau "bahasa Inggrisnya apa ya", dan dia memberi satu kalimat siap ucap
  dari ceritamu sendiri, lalu mengajakmu mencoba versimu.
- **Menenangkan saat grogi.** Kamera membaca wajah di perangkat (kontak mata, ketegangan). Kalau kamu tampak tegang, atau bilang
  "saya gugup", dia menenangkan dulu sebelum bertanya.
- **Bisa pamit seperti telepon biasa.** "Makasih kak" dibalas "mau lanjut atau udahan?", dan "udahan" menutup telepon.
- **Suara dua arah yang cepat** dan avatar yang bibirnya mengikuti suara, berkedip, dan mengangguk saat kamu bicara.

---

## Slide 5 — Catatan setelah telepon (bukan rapor)

Setelah menutup telepon, pengguna mendapat **catatan telepon**:

| Bagian | Isinya |
|---|---|
| Yang udah oke | Hal spesifik yang sudah bagus dari obrolan tadi |
| Yang perlu dilatih | Satu–tiga hal berikutnya, dibilang santai |
| Kalimat yang sempat kamu pelajari | Kalimat siap ucap dari obrolan, bisa **didengar** ulang dengan suara lawan bicara |
| Cara bicaramu | Kata pengisi ("eh", "anu") yang muncul dan tempo bicara (kata per menit), dihitung dari ucapan saja |

- **Jujur:** kalimat siap ucap tidak boleh berisi angka atau hasil yang tidak pernah kamu sebut. Aplikasi menyaringnya otomatis
  (contoh: "…dan omzet naik 20%" dibuang kalau kamu tidak pernah bilang omzet naik).
- **Kemajuan dari telepon ke telepon** di dasbor: grafik tempo dan kata pengisi per 100 kata, tanpa skor.
- **Dibawa pulang lewat QR**, rekaman obrolan bisa diputar ulang, dan dosen pembimbing bisa melihat catatan mahasiswanya lewat
  fitur **Kelas** (mahasiswa bergabung dengan kode kelas).

---

## Slide 6 — Inovasi teknis

```
Mikrofon ─► pengenal suara browser / Whisper ─► LLM dalam peran (Groq) ─► penjaga kalimat ─► suara neural ─► Speaker
Kamera ──► MediaPipe Face Landmarker di browser (kontak mata, ketegangan) ─► tag "tegang" ke lawan bicara
```

- **Dua mode.** *Online* (dipakai di booth): LLM di Groq menjawab ±1 detik, suara neural Microsoft ±0,7 detik per kalimat
  (diukur 14 Des 2026). *Offline*: semuanya di laptop (faster-whisper, Qwen lewat Ollama, Piper), untuk tempat tanpa internet
  atau yang mewajibkan data tidak keluar.
- **Tahan gangguan.** Kalau kuota satu model habis, giliran pindah ke model lain; kalau semua cloud mati, ada lawan bicara
  cadangan offline; kalau suara online macet, suara browser mengambil alih. Telepon tidak pernah berhenti di tengah jalan.
- **Penjaga kalimat** di atas model: membuang angka/hasil karangan dari kalimat siap ucap, menahan tips yang tidak diminta,
  meminta ulang balasan yang tiba-tiba berbahasa Inggris penuh di telepon berbahasa Indonesia, memastikan satu pertanyaan per giliran.
- **Wajah tidak pernah dikirim.** Analisis kamera berjalan di browser; yang dikirim hanya label seperti "tegang".
- Diuji dengan **[ISI: jumlah, saat ini 312]** tes otomatis, ditambah telepon sungguhan ke model cloud untuk setiap perubahan gaya bicara.
- **[ISI]** Dari `php artisan voic:latency`: jeda rata-rata dari pengguna selesai bicara sampai suara lawan bicara terdengar,
  diukur di laptop dan jaringan booth.

---

## Slide 7 — Bukti dari pengguna

**[ISI] Wajib ada, ini yang paling dicari juri.** Cara mengumpulkannya: [uji_coba_pengguna.md](uji_coba_pengguna.md)
(peserta menelpon 3 kali dengan kode P01, P02, …, lalu mengisi kuesioner). Angka di bawah keluar dari `php artisan voic:study-report`,
yang hanya memberi kalimat untuk slide kalau datanya memang menunjukkan perbaikan.

| Data | Hasil |
|---|---|
| Jumlah peserta uji | [ISI] orang (mahasiswa tingkat akhir / pencari kerja / tim startup) |
| Kata pengisi per menit, telepon ke-1 → ke-3 | [ISI] → [ISI] |
| "Lebih percaya diri setelah latihan" (setuju, 4–5) | [ISI]% |
| "Rasanya seperti ngobrol dengan orang sungguhan" (setuju) | [ISI]% |
| Kutipan pengguna | "[ISI]" — nama, jurusan |

---

## Slide 8 — Dibandingkan alternatif

| | Latihan sendiri / teman | Chatbot AI umum (mode suara) | Coaching profesional | **VOIC** |
|---|---|---|---|---|
| Lawan bicara dalam peran (HR, dosen, investor) | Kadang | Harus diatur sendiri | Ya | **Ya, siap pakai** |
| Bertanya balik dari omonganmu | Jarang | Ya | Ya | **Ya** |
| Bahasa campur Indonesia–Inggris yang natural | Ya | Kaku | Tergantung | **Ya** |
| Membaca grogi dari wajah dan ucapan | Ya | Tidak | Ya | **Ya** |
| Catatan + kalimat siap ucap yang jujur | Tidak | Tidak terstruktur | Ya | **Ya** |
| Tanpa tekanan nilai | Ya | Ya | Tidak selalu | **Ya** |
| Biaya per latihan | Gratis | Gratis / berlangganan | Mahal | **Gratis untuk pengguna** |

---

## Slide 9 — Model bisnis & keberlanjutan

Versi lengkap (harga, biaya, rencana 12 bulan, risiko): [model_bisnis.md](model_bisnis.md).

**[ISI / sesuaikan dengan rencana tim.]** Usulan awal:
- **Kampus & career center (B2B):** latihan sidang dan persiapan kerja; dosen memantau lewat fitur Kelas. Mode offline cocok untuk
  lab kampus yang mewajibkan data tetap di dalam.
- **Inkubator & program startup:** latihan pitching dengan investor AI sebelum demo day.
- **Pengguna umum (freemium):** web dan aplikasi mobile gratis, fitur lanjutan berbayar.
- **Biaya per telepon kecil:** ±2.000 token LLM per giliran; kuota gratis cukup untuk demo, skala besar butuh paket berbayar
  **[ISI: hitung biaya per telepon 10 menit dengan harga Groq saat ini]**.

---

## Slide 10 — Peta jalan

| Status | Rencana |
|---|---|
| ✅ Selesai | Telepon video dengan 3 lawan bicara, bahasa Indonesia & Inggris, suara dua arah, avatar hidup, baca wajah, catatan telepon dengan kalimat yang bisa didengar, grafik kemajuan, QR, fitur Kelas untuk dosen, mode booth, aplikasi mobile (Expo) |
| 🔄 Berjalan | Uji coba pengguna (3 telepon + kuesioner); model lokal hasil pelatihan sendiri untuk mode offline |
| ⏭️ Berikutnya | **[ISI]** Uji coba di kampus mitra, lebih banyak lawan bicara (mis. HR bank, penguji beasiswa), baca wajah di aplikasi mobile |

---

## Slide 11 — Penutup

**"Latihan ngomong yang rasanya seperti nelpon teman, bukan ujian, dan bisa diulang kapan saja."**
Ajak juri mencoba langsung: pindai QR di layar booth.

---

# Naskah elevator pitch (60 detik)

> "Bapak/Ibu juri, wawancara kerja, sidang skripsi, dan pitching sering ditentukan bukan oleh isi materi, tetapi oleh cara kita
> ngomong saat ditanya balik. Sayangnya, latihannya cuma bisa sendiri di depan cermin, atau minta tolong teman yang jarang
> bertanya seperti HR atau dosen.
>
> Kami membuat **VOIC**: kamu tinggal menelpon HR, dosen penguji, atau investor AI lewat video call. Dia menanggapi omonganmu,
> bertanya balik, ngobrol campur Indonesia–Inggris seperti orang Jakarta, menenangkan kalau kamu grogi, dan memberi kalimat siap ucap
> kalau kamu buntu. Tanpa nilai, jadi rasanya ngobrol, bukan ujian. Setelah telepon, kamu dapat catatan: yang sudah oke, yang perlu
> dilatih, dan kalimat yang bisa kamu dengar ulang.
>
> **[ISI: satu kalimat hasil uji pengguna dari voic:study-report, misal "Dari 25 mahasiswa yang menelpon tiga kali, kata pengisi
> turun dari 6 ke 3 per menit."]** Silakan coba sekarang, cukup pindai QR ini dengan HP Bapak/Ibu."

---

# Skenario demo booth (3 menit)

**Persiapan sebelum juri datang:** jalankan `jalankan_voic.bat` → **[2] Online**, cek `php artisan voic:doctor`, buka `/sambut` di
layar booth (QR untuk HP) dan `/booth` (PIN) di laptop operator. Pakai headset bermikrofon kalau ruangan bising. Lihat juga
[kesiapan_demo.md](kesiapan_demo.md).

**Menit 0–0,5: Mulai (30 detik)**
1. Juri memindai QR di `/sambut` dengan HP-nya (atau pakai laptop), mengisi nama panggilan, memilih lawan bicara.
2. Izinkan mikrofon dan kamera. Lawan bicara langsung menyapa dengan suara dan menyebut nama juri.

**Menit 0,5–2,5: Juri ngobrol langsung (2 menit)**
1. Juri bercerita 2–3 kali. Tunjukkan bahwa tanggapannya **menyebut detail dari omongan juri**: ini momen "wow"-nya.
2. Minta juri bilang **"bingung jelasinnya"**: lawan bicara memberi satu kalimat siap ucap dari cerita juri sendiri.
3. Kalau sempat, juri bilang **"saya gugup"** atau menunduk: lawan bicara menenangkan dulu.
4. Juri bilang **"makasih kak"** → "mau lanjut atau udahan?" → **"udahan"**: telepon tertutup sendiri.

**Menit 2,5–3: Catatan (30 detik)**
1. Tunjukkan catatan telepon: yang udah oke, yang perlu dilatih, dan tekan **Dengar** di kalimat yang dipelajari.
2. Juri menyimpan catatannya lewat **QR**. Tutup dengan: "Tadi itu bukan tes, cuma ngobrol, dan latihannya terjadi sambil jalan."

**Rencana cadangan**
- Internet booth lambat atau mati: aplikasi tetap menjawab dengan lawan bicara cadangan offline dan suara browser; `voic:doctor`
  menunjukkan bagian yang bermasalah.
- Ruangan terlalu bising: pakai headset, atau ketik jawabannya (tombol ketik di layar telepon).
- **[ISI: siapkan video demo cadangan 2 menit.]**

---

# Antisipasi pertanyaan juri

**Q: Apa bedanya dengan ChatGPT mode suara?**
> ChatGPT asisten umum: kamu harus mengatur sendiri perannya, dan dia tetap terdengar seperti asisten. VOIC langsung menjadi HR,
> dosen penguji, atau investor dengan gaya bicara masing-masing, tidak pernah mengaku AI, membaca grogi dari wajah dan ucapan,
> memberi kalimat siap ucap yang dijaga tidak mengarang angka, dan menutup dengan catatan telepon serta grafik kemajuan.

**Q: Kenapa tidak ada nilai? Bagaimana tahu pengguna membaik?**
> Nilai membuat latihan terasa seperti ujian lagi, padahal masalah utamanya grogi. Kemajuan tetap terukur tanpa skor: kata pengisi
> per menit dan tempo bicara dari telepon ke telepon, plus kuesioner. **[ISI: hasil uji pengguna.]**

**Q: Bagaimana kalau AI-nya mengarang atau melantur?**
> Di atas model ada penjaga kalimat: angka dan hasil yang tidak pernah diucapkan pengguna dibuang dari kalimat siap ucap, tips hanya
> muncul saat ada gunanya, balasan yang tiba-tiba berbahasa Inggris penuh diminta ulang, dan waktu telepon diatur aplikasi, bukan AI.
> Setiap perubahan gaya bicara diuji dengan telepon sungguhan sebelum dipakai.

**Q: Data dan privasi?**
> Pengguna menyetujui dulu sebelum mulai. Di mode online, teks omongan diproses AI cloud (Groq) dan suara lawan bicara dibuat
> layanan suara Microsoft; video wajah tidak pernah dikirim, hanya dianalisis di browser. Rekaman dan catatan disimpan di laptop VOIC (di booth: laptop booth)
> dan data tamu dihapus otomatis setelah 7 hari. Untuk kampus yang mewajibkan data tidak keluar, ada mode offline.

**Q: AI-nya buatan sendiri?**
> Kami tidak membuat model bahasa dari nol. Yang kami bangun: persona dan gaya bicara tiap lawan bicara, alur telepon, penjaga
> kalimat, pembacaan wajah, catatan dan pengukuran cara bicara, serta mode offline dengan model terbuka (Qwen) di laptop.
> **[ISI kalau sudah ada: hasil pelatihan model lokal, dari `php artisan voic:compare-models --score`.]**

**Q: Berapa orang bisa memakai bersamaan?**
> Dengan kuota gratis, nyaman untuk 3–4 orang menelpon bersamaan (diuji 14 Des 2026), tapi kuota harian gratisnya hanya cukup
> ±10 telepon sehari; setelah itu model cadangan yang menjawab. Untuk kampus dan hari ramai dipakai paket berbayar, yang dibayar per
> pemakaian; biayanya **[ISI: hitung dari harga Groq]** per telepon 10 menit.

**Q: Siapa yang akan membayar?**
> **[ISI: sesuaikan dengan slide model bisnis.]**
