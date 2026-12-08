# Modul: Kalkulator Tanggal dan Hari Kerja

## Identitas dan tujuan
- **ID:** `date-workday`; kategori **Lainnya**. Menghitung selisih hari dan menambah/mengurangi hari kerja dengan akhir pekan serta libur yang bisa diatur.
- Pengguna: siapa pun yang mengatur tenggat, masa kerja, atau cuti.

## Alur dan contoh
1. Pilih hitung selisih atau tambah/kurangi hari kerja.
2. Pilih tanggal dan konfigurasi akhir pekan.
3. Pakai libur resmi jika dataset tersedia atau masukkan tanggal libur sendiri.

## Input, output, validasi
- Tanggal kalender valid format ISO.
- Selisih dilaporkan dalam hari kalender (tanpa menghitung hari awal sebagai satu hari tambahan).
- Penambahan hari kerja tidak menghitung tanggal awal; penghitungan rentang kerja menghitung kedua ujung.
- Hari libur nasional dan cuti bersama ditandai terpisah.
- Hanya tanggal resmi terverifikasi dimuat. Bila tahun kosong, peringatan ditampilkan dan pengguna bisa memasukkan tanggal sendiri.
- UI ID/EN.

## Batas, privasi, penyimpanan, ekspor
- Data referensi `src/data/holidays-id.json`, memuat `updatedAt` dan sumber resmi. Saat ini tahun belum berisi daftar tanggal terverifikasi; tidak ada tanggal yang ditebak.
- Hari libur kustom hanya berada di memori halaman. Tidak ada request jaringan.

## Tes dan kriteria selesai
- Unit: selisih, lompatan hari kerja maju/mundur, akhir pekan khusus, hari libur resmi/kustom, tanggal invalid.
- UI smoke: contoh, kalkulasi, konfigurasi akhir pekan/libur, ID/EN, mobile/desktop, tanpa request eksternal.
- [x] Implementasi, dokumentasi, unit, smoke, build, cek dua: `npm ci` bersih, browser baru, selisih kerja/hari kalender, lompatan hari kerja, hari custom, warning saat data resmi kosong, ID/EN, 360/1280 px, dashboard dibanding baseline, layar baru diinspeksi.
