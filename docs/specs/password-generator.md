# Modul: Pembuat Password

## 1. Identitas

- **ID:** `password-generator`
- **Kategori:** Lainnya
- **Tujuan:** Membuat password acak dengan sumber acak kriptografis browser dan opsi karakter yang dapat dipahami pengguna.
- **Pengguna:** Siapa pun yang perlu membuat password baru secara lokal.

## 2. Alur pengguna dan contoh

1. Buka **Pembuat Password**, pilih panjang dan kelompok karakter.
2. Tekan **Buat password** (atau **Coba dengan contoh** untuk membuat setelan contoh 20 karakter dengan empat kelompok aktif).
3. Salin password atau unduh file teks jika memang diperlukan.

Password pertama tidak dibuat otomatis saat halaman dibuka. Nilai awal ditampilkan sebagai empty state.

## 3. Input, output, validasi, dan pesan

- **Input:** Panjang 4–128 karakter; huruf kecil, huruf besar, angka, simbol; opsi menghindari karakter yang mudah tertukar.
- **Output:** Satu password acak, estimasi entropi kasar, tombol salin, tombol unduh `.txt`.
- **Validasi:** Panjang harus bilangan bulat 4–128; sedikitnya satu kelompok dipilih. Algoritma memastikan panjang 4 minimum cukup untuk kelompok yang tersedia.
- **ID/EN:** Pesan kesalahan panjang/kelompok jelas. Clipboard yang gagal menyarankan salin manual. Download tersedia setelah password dibuat.
- **EN:** Pesan validasi dan aksi tersedia dalam Bahasa Inggris.

## 4. Batas dan kasus tepi

- Panjang maksimum 128 karakter.
- Karakter diambil memakai `crypto.getRandomValues` dengan rejection sampling agar pemetaan indeks tidak bias modulo.
- Jika Web Crypto tidak tersedia, password tidak dibuat dan pengguna diberi petunjuk untuk memakai browser aman/terkini.
- Tidak ada input file, request jaringan, log, telemetry, localStorage, IndexedDB, atau sinkronisasi.

## 5. Mode dan cadangan

- Mode sepenuhnya lokal di browser.
- Tidak ada AI atau layanan online.
- Jika Web Crypto tidak tersedia, tidak ada random lemah sebagai fallback; pengguna dapat mencoba browser/perangkat lain.

## 6. Penyimpanan

- Password hanya berada di state memori halaman sampai reset, navigasi, atau halaman ditutup.
- Tidak ada kunci penyimpanan atau migrasi. Backup lokal tidak perlu mencakup output sementara.

## 7. Ekspor

- Salin ke clipboard setelah tindakan eksplisit pengguna.
- Unduh password sebagai `.txt` setelah tindakan eksplisit. UI memperingatkan bahwa file unduhan tidak dienkripsi.

## 8. Tes dan contoh

- **Unit:** panjang, keanggotaan alfabet terpilih, minimal satu karakter dari tiap kelompok, pengecualian karakter mirip, validasi, dan entropi.
- **E2E:** buat password, salin, unduh dan baca isi hasil, reset, cari alat, bahasa ID/EN, viewport 360 px, tanpa request eksternal/error console.
- Karena generator bersifat acak, tidak membandingkan password literal; tes memeriksa properti dan batasannya.

## 9. Kriteria selesai

- [x] Unit dan smoke Playwright lulus.
- [x] Build produksi lulus.
- [ ] Profil browser baru dan fixture berbeda diuji pada cek kedua.
- [x] Alur ID/EN dan lebar 360 px tanpa overflow/error.
- [x] Tidak ada perubahan style/token/komponen bersama.
- [x] README, inventory, verification, progress, dan UI changelog diperbarui.
- [x] Cek kedua dari `npm ci`, build ulang, dan profil browser baru.
- [x] Bandingkan dashboard desktop/mobile dengan baseline: pola visual tetap, kategori Lainnya bertambah satu kartu (perubahan yang diharapkan). Layar modul baru tidak punya baseline lama; inspeksi screenshot desktop/mobile dilakukan.
