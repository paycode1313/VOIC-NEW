# Panduan Uji Coba Pengguna & Bukti untuk Juri

> Struktur repo: `frontend/` (tampilan web), `backend/` (Laravel + `ai_service/`), `mobile/`. Jalankan perintah `php artisan` dan `python ai_service/...` dari folder `backend/`, dan perintah `npm` dari folder `frontend/`.

Tiga bukti yang dicari juri, dan perintah yang menghasilkannya:

| Bukti | Perintah | Masuk ke slide |
|---|---|---|
| Pengguna membaik setelah latihan | `php artisan voic:study-report` | Slide 7 (Bukti dari pengguna) |
| AI hasil pelatihan lebih nyambung | `php artisan voic:compare-models` | Slide 6 (Inovasi teknis) |
| Penguji menjawab cukup cepat | `php artisan voic:latency` | Slide 6 dan skenario demo |

---

## 1. Uji coba ke pengguna (20–30 peserta)

### Persiapan
1. Siapkan daftar kode peserta: `P01`, `P02`, … Catat di kertas/spreadsheet tim **siapa memegang kode apa**.
   Di aplikasi hanya kodenya yang tersimpan (tanpa nama, tanpa rekaman).
2. Pilih peserta yang sesuai target: mahasiswa tingkat akhir (sidang/wawancara) atau tim startup (pitching).
3. Jelaskan ke peserta: menelpon 3 kali dengan lawan bicara yang sama (10 menit per telepon), sebaiknya di hari berbeda
   atau minimal dengan jeda.

### Pelaksanaan
1. **Cara termudah:** cetak tautan undangan dengan `php artisan voic:study-links --count=25` (atur dulu `VOIC_PUBLIC_URL`
   supaya bisa dibuka dari HP), lalu kirim satu tautan ke tiap peserta (mis. lewat WhatsApp). Kodenya langsung tersimpan.
   Jalankan perintah yang sama kapan saja untuk melihat siapa yang sudah menelpon berapa kali dan siapa yang **belum**
   mengisi kuesioner.
2. Tanpa tautan: peserta membuka `/latihan`, memilih lawan bicara, lalu di langkah terakhir membuka
   **"Punya kode peserta uji coba?"** dan mengisi kodenya (mis. `P07`). Kode diingat untuk telepon berikutnya di perangkat yang sama.
3. Setelah telepon, catatan telepon menampilkan "latihan ke-1 dari 3". Ulangi sampai 3 kali.
4. Setelah telepon ke-3, catatan telepon menampilkan **kuesioner 6 pertanyaan** (skala 1–5 + komentar). Pastikan peserta mengisinya.

Tips supaya datanya kuat:
- Lawan bicara dan topik sebaiknya sama di ketiga telepon, supaya perbandingannya adil.
- Minta peserta **bicara**, bukan mengetik: tempo dan kata pengisi hanya dihitung dari ucapan.
- Jangan bantu peserta menjawab. Biarkan lawan bicara dan catatan VOIC yang membantu.
- Minta 2–3 peserta menulis testimoni singkat beserta nama dan jurusan (dengan izin mereka) untuk slide.

### Rekap
```bash
php artisan voic:study-report
```
Hasilnya:
- Tabel rata-rata telepon ke-1 vs ke-3: kata pengisi per menit, menit bicara, kata per menit.
  (Data lama dari mode ujian lewat API ikut dengan skor band dan 4 kriterianya.)
- Rata-rata kuesioner dan persentase "setuju" (nilai 4–5).
- **Kalimat siap pakai** untuk pitch deck, hanya kalau kata pengisi memang turun. Kalau tidak, perintah ini memperingatkan
  supaya tidak mengklaim peningkatan, dan hanya menawarkan hasil kuesioner.
- File di `storage/app/study/`: `peserta.csv`, `kuesioner.csv`, `grafik.html` (buka di browser, screenshot untuk slide).

Data uji coba tidak ikut terhapus oleh penghapusan otomatis data tamu (`voic:prune`), karena hanya berisi kode dan angka.

> Catatan kejujuran: kata pengisi yang turun bisa juga karena peserta makin terbiasa dengan formatnya. Kalau juri menanyakan
> ini, jawab terus terang, dan bila sempat, tambahkan kelompok pembanding (peserta yang latihan dengan cara biasa) atau
> tanyakan ke peserta apakah mereka merasa terbantu (kuesioner).

---

## 2. Model lama vs model hasil pelatihan (`voic-coach`)

1. Kumpulkan data latih (dialog Kimi di `backend/ai_service/datasets/kimi/`, lihat README di sana), lalu:
   ```bash
   php artisan voic:export-training-data
   ```
   Perintah ini juga membuat **set uji** `voic_exam_eval.jsonl` yang tidak dipakai saat melatih.
2. Latih di Colab, pasang di Ollama sebagai `voic-coach`.
3. Buat lembar penilaian buta:
   ```bash
   php artisan voic:compare-models --a=voic-qwen --b=voic-coach --limit=30
   ```
   Kedua model menjawab giliran uji yang sama. File `storage/app/compare/penilaian.csv` berisi dua balasan per baris
   dengan **urutan diacak**, jadi penilai tidak tahu mana model lama dan mana model baru.
4. Minta 2–3 orang (sebaiknya bukan pembuat model) mengisi nilai 1–5 untuk *nyambung*, *alami*, dan *tepat*.
   Satu file per penilai: `penilaian_rina.csv`, `penilaian_budi.csv`, dst. **Jangan buka `kunci.json`.**
5. Hitung hasilnya:
   ```bash
   php artisan voic:compare-models --score
   ```
   Keluar rata-rata per model, persentase model baru dinilai lebih baik, waktu menjawab, dan kalimat untuk pitch deck.

Opsional: tambahkan `--judge=openrouter/nvidia/nemotron-3-ultra-550b-a55b:free` agar model besar ikut menilai.
Ingat batas 50 permintaan per hari untuk akun OpenRouter gratis (1 permintaan per contoh).

---

## 3. Kecepatan penguji

- **Otomatis dari telepon sungguhan:** setiap giliran mencatat waktu suara → teks, sampai suara penguji terdengar, dan total.
  ```bash
  php artisan voic:latency
  ```
- **Uji sekarang di laptop demo** (tanpa peserta):
  ```bash
  php artisan voic:latency --live
  ```

Target: penguji mulai bicara **di bawah 3 detik** untuk 90% giliran.

Hasil pengukuran pertama (11 Nov 2026, laptop Intel i5-8250U, RAM 8 GB, tanpa GPU, model `qwen2.5:3b`):
**median ±25 detik**. CPU ini hanya membaca prompt ±15 token/detik dan menulis ±4–5 token/detik. Pilihan perbaikan
ada di [kesiapan_demo.md](kesiapan_demo.md#1-laptop-demo--kecepatan-ai).
