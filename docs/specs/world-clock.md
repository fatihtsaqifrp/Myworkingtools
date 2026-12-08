# Modul: Jam Dunia dan Zona Waktu

## Identitas dan tujuan
- **ID:** `world-clock`; kategori **Lainnya**. Membandingkan waktu beberapa kota dan mengubah waktu rapat antar zona IANA.
- Pengguna: tim jarak jauh, pelancong, dan siapa pun yang menjadwalkan pertemuan lintas negara.

## Alur dan contoh
1. Lihat jam kota yang disediakan atau masukkan zona IANA sendiri.
2. Atur tanggal/waktu rapat dan zona asal.
3. Lihat waktu setara di beberapa zona tujuan dan salin ringkasannya.

## Input, output, validasi
- Zona waktu memakai `Intl.DateTimeFormat`; DST mengikuti aturan browser.
- Input rapat berupa tanggal/waktu lokal dan zona asal IANA; output berisi waktu di zona Jakarta, London, New York, dan Tokyo.
- Zona tidak dikenal, waktu kalender tidak valid, dan jam lokal yang hilang saat DST ditolak.
- Saat jam berulang karena DST, pilih kemunculan pertama dan beri keterangan.
- Semua teks UI ID/EN.

## Batas, privasi, penyimpanan, ekspor
- Tidak ada API, geolokasi, atau penyimpanan. Input diproses lokal.
- Mendukung zona IANA yang diketahui browser; aturan timezone bergantung pada database browser.
- Salin ringkasan dilakukan atas klik pengguna.

## Tes dan kriteria selesai
- Unit untuk DST London/New York, tanggal invalid, zona salah, dan jam lokal hilang/berulang.
- UI smoke untuk jam kota, rapat lintas zona, salin, ID/EN, 360/1280 px, tanpa request eksternal.
- [x] Implementasi, dokumentasi, unit, smoke, build, cek dua: `npm ci` bersih, build, konteks browser baru, ID/EN, fixture waktu tetap, 360/1280 px, screenshot dashboard dibanding baseline, dan layar baru diinspeksi.
