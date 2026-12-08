# Modul: Timestamp, UUID, dan Cron

## Identitas dan tujuan
- **ID:** `dev-utilities`; kategori **Engineering**. Menyediakan konversi waktu, pembuatan UUID, dan penjelasan cron lima kolom secara lokal.
- Pengguna: pengembang dan operator sistem.

## Alur dan contoh
1. Pilih Timestamp, UUID, atau Cron.
2. Masukkan epoch, jumlah UUID, atau ekspresi cron; gunakan contoh siap pakai.
3. Salin hasil dan periksa validasi.

## Input, output, validasi
- Epoch detik/milidetik ⇄ ISO dan zona waktu IANA pilihan pengguna.
- UUID v4 memakai `crypto.randomUUID` bila tersedia, fallback Web Crypto aman; maksimum 500 per permintaan.
- Cron menerima 5 field standar: angka, `*`, daftar, rentang, dan langkah; menampilkan arti sederhana ID/EN dan 5 jadwal berikutnya. Ekspresi tidak didukung ditolak dengan pesan.

## Batas, privasi, penyimpanan, ekspor
- Semua lokal, tidak disimpan/dikirim; zona waktu diperiksa melalui Intl.
- Hitung 5 jadwal maksimum dalam 5 tahun ke depan.

## Tes dan kriteria selesai
- Unit untuk konversi epoch, UUID, ekspresi cron umum/invalid, DST dan batas pencarian.
- UI smoke untuk ketiga tab, contoh, salin, ID/EN, 360/1280 px tanpa request eksternal.
- [x] Implementasi, dokumentasi, unit, smoke, dan build. ⚠️ Cek dua setelah `npm ci` dan perbandingan screenshot baseline belum dilakukan.
