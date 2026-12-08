# Modul: Terbilang

## Identitas dan tujuan
- **ID:** `terbilang`; kategori **Lainnya**. Mengubah angka menjadi kata Bahasa Indonesia untuk membantu membaca nominal.
- Pengguna: siapa pun yang perlu membaca angka atau nominal.

## Alur dan contoh
1. Masukkan angka atau pilih contoh 2.500.000.250.
2. Aktifkan pilihan desimal atau akhiran rupiah bila diperlukan.
3. Salin hasil; semua hitungan berjalan lokal.

## Input, output, validasi
- Menerima angka desimal hingga 15 digit bilangan bulat, maksimal 6 angka desimal.
- Menolak input kosong, notasi eksponen, pemisah ribuan yang ambigu, dan nilai di luar batas.
- Contoh wajib: 0, 11, 100, 101, 1.000, 1.001, 1.000.000, 2.500.000.250, 1,5.
- UI ID/EN; ejaan hasil selalu Bahasa Indonesia.

## Batas, privasi, penyimpanan, ekspor
- Lokal; tidak disimpan dan tidak dikirim. Salin ke clipboard atas klik.
- Batas angka 999.999.999.999.999,999999.

## Tes dan kriteria selesai
- Unit untuk angka dasar, skala ribu hingga triliun, negatif, desimal, akhiran, dan input invalid.
- UI smoke untuk pencarian, contoh, salin, reset, ID/EN, mobile/desktop, tanpa request eksternal.
- [x] Implementasi, dokumentasi, unit, smoke, build, cek dua: install bersih, konteks browser baru, fixture uji, ID/EN, lebar 360/1280 px, screenshot dashboard dibanding baseline (jumlah kartu bertambah sesuai daftar), dan layar baru diinspeksi.

- [x] Implementasi, dokumentasi, unit, smoke, build, cek dua: install bersih, konteks browser baru, fixture uji, ID/EN, lebar 360/1280 px, screenshot dashboard dibanding baseline (jumlah kartu bertambah sesuai daftar), dan layar baru diinspeksi.
