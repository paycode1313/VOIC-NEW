# Rules & Collaboration Guidelines - VOIC

> Struktur repo: `frontend/` (tampilan web), `backend/` (Laravel + `ai_service/`), `mobile/`. Jalankan perintah `php artisan` dan `python ai_service/...` dari folder `backend/`, dan perintah `npm` dari folder `frontend/`.

## 1. Git
- Semua anggota tim bekerja langsung di `main`, jadi yang lain cukup `git pull origin main`.
- Sebelum push: `git pull` dulu, jalankan test (`php artisan test` di `backend/`), baru push. Jangan `push --force`.
- Commit kecil-kecil dengan pesan yang menjelaskan apa dan kenapa.

## 2. Aturan Database Tim
- Database: MySQL `voic_db` (aplikasi) dan `voic_testing` (test). Jangan jalankan `migrate:fresh` di laptop booth:
  perintah itu menghapus semua data di `voic_db`.
- **DILARANG** saling kirim file `.sql` via WhatsApp/Drive.
- Setiap ada perubahan struktur tabel, wajib buat file migration baru: 
  `php artisan make:migration deskripsi_perubahan`
- Anggota tim lain cukup menjalankan `php artisan migrate` setelah pull kode terbaru.

## 3. Standar Coding Laravel
- Gunakan bahasa Inggris untuk penamaan variabel, kolom database, dan controller.
- Terapkan Controller yang bersih (hindari logic yang terlalu menumpuk di file Route).