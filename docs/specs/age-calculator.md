# Modul: Kalkulator Usia

## Identitas dan tujuan

- **ID:** `age-calculator`; kategori **Lainnya**.
- Menghitung usia kalender, total hari hidup, dan ulang tahun berikutnya dari tanggal lahir.
- Untuk penggunaan umum; bukan penilaian medis atau administrasi resmi.

## Alur dan contoh

1. Masukkan tanggal lahir atau tekan **Coba contoh** (1 Januari 2000).
2. Kalkulator memakai tanggal hari ini dari browser; pengguna dapat mengubah tanggal acuan untuk menghitung tanggal historis.
3. Salin atau unduh ringkasan teks; **Reset** menghapus hasil.

## Input, output, validasi

- Input tanggal lahir wajib; tanggal acuan opsional dan default hari ini.
- Tanggal harus valid dan tanggal lahir tidak boleh setelah tanggal acuan.
- Output: tahun, bulan, hari; total hari; ulang tahun berikutnya dan jumlah hari menuju tanggal tersebut.
- Tahun kabisat: ulang tahun 29 Februari jatuh pada 28 Februari di tahun nonkabisat.
- Pesan validasi, empty state, aksi, dan error tersedia dalam ID/EN.

## Batas, privasi, penyimpanan, ekspor

- Tanggal dibaca sebagai tanggal kalender, tidak dipengaruhi zona waktu lokal/DST.
- Tidak ada request jaringan, AI, file input, storage, logging, atau sinkronisasi.
- Salin dan unduh TXT terjadi hanya setelah klik. Tanggal lahir dan hasil tetap di memori halaman; file teks hasil tidak dienkripsi.

## Tes dan kriteria selesai

- Unit: ulang tahun hari ini, ulang tahun berikutnya, pergantian bulan/tahun, 29 Februari, invalid/future date, total hari.
- Playwright: pencarian alat, contoh, reset, clipboard, isi TXT unduhan, ID/EN, 360 dan 1280 px, tanpa page error/request eksternal.
- [x] Spec sebelum implementasi; unit, smoke, build, README/inventory/verification/progress/UI changelog.
- [x] Cek kedua dari install bersih (`npm ci`), build dan production smoke selesai. Screenshot mobile/desktop alat baru diinspeksi; belum ada baseline alat lama untuk perbandingan.
