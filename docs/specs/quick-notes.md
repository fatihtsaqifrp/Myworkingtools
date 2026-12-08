# Modul: Catatan Cepat

## Identitas dan tujuan
- **ID:** `quick-notes`; kategori **Lainnya**. Membuat, mencari, memberi tag, menyematkan, dan mengekspor catatan Markdown pribadi.
- Pengguna: individu yang perlu menyimpan catatan ringan di perangkat.

## Alur dan contoh
1. Buat catatan baru atau gunakan contoh rapat singkat.
2. Tulis Markdown, beri tag, sematkan catatan penting, dan cari teks/tag.
3. Pratinjau hasil atau ekspor Markdown/TXT.

## Input, output, validasi
- Judul wajib (maks. 160 karakter), isi maksimal 20.000 karakter, tag maksimal 12 per catatan.
- Maksimal 200 catatan.
- Pratinjau memakai `react-markdown`, melewatkan HTML mentah, dan hanya mengizinkan URL aman.
- UI ID/EN.

## Batas, privasi, penyimpanan, ekspor
- localStorage `fwt.quick-notes.v1`, skema 1; termasuk backup lokal dan divalidasi saat impor.
- Catatan hanya ada di browser kecuali pengguna mengekspor file.
- JSON backup aplikasi dan ekspor satu catatan `.md`/`.txt`.

## Tes dan kriteria selesai
- Unit: validasi/skema/batas/tag/CSV? tidak ada CSV.
- UI smoke: buat, cari, tag, pin, preview tanpa HTML aktif, reload, ekspor, ID/EN, 360/1280 px, no external requests.
- [x] Implementasi, dokumentasi, unit, smoke, build, cek dua: `npm ci` bersih, browser baru, data tersimpan setelah reload, ekspor, sanitasi HTML/link, ID/EN, 360/1280 px, dashboard dibanding baseline, screenshot layar baru diinspeksi.
