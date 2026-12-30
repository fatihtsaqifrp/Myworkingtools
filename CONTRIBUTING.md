# Berkontribusi ke fatihworkingtools

[Cari pekerjaan di roadmap](https://github.com/fatihtsaqifrp/Myworkingtools/wiki/Roadmap) atau [buka laporan](https://github.com/fatihtsaqifrp/Myworkingtools/issues/new/choose). Untuk masalah tampilan, sertakan ukuran layar dan tangkapan layar dengan data contoh.

## Menjalankan aplikasi

Gunakan Node.js 22 seperti pada Dockerfile. Jika tidak punya akses tulis, buat fork dan gunakan alamat fork sebagai sumber clone.

```bash
git clone https://github.com/fatihtsaqifrp/Myworkingtools.git
cd Myworkingtools
npm ci
npm run setup:hooks
git switch -c fix/nama-perbaikan
npm run dev
```

Buka alamat yang ditampilkan Vite. Untuk fitur API, ikuti [pengaturan server lokal di README](README.md) dan jalankan `npm start` di terminal lain. Gunakan data sintetis dan jauhkan berkas .env dari commit.

## Memilih pemeriksaan

| Perubahan | Perintah |
| --- | --- |
| Wiki dan navigasi | `node scripts/check-wiki.mjs` |
| Penyimpanan lokal | `npm run test:site-backup` dan `npm run test:site-backup:browser` |
| Pelacak siklus | `node --test tests/menstrual-daily.test.mjs` |
| Smart Mailing | `npm run test:smart-mailing` |
| Aplikasi | `npm run build` |

Tes browser Backup lokal menggunakan dua profil kosong dan data sintetis. Jalankan Chromium Playwright dan aplikasi lokal terlebih dahulu. Tes memakai `http://127.0.0.1:5173/` secara bawaan. Atur `SMOKE_URL` untuk menguji build produksi lokal di port lain.

## Mengirim perubahan

1. Tinjau `git diff --cached`. Sertakan hanya berkas terkait.
2. Ikuti [aturan Git dan versi](https://github.com/fatihtsaqifrp/Myworkingtools/wiki/Aturan-Git-dan-Versi) untuk menyimpan changelog.
3. Buka pull request dengan langkah uji dan hasilnya. Sebutkan dampak terhadap data lama jika ada.

Untuk Wiki, edit sumber di [wiki-pages](wiki-pages) agar perbaikan bertahan saat sinkronisasi. Halaman Changelog dibuat otomatis dari [CHANGELOG.md](CHANGELOG.md).

## Sinkronisasi Projects

Pemilik repo dapat menjalankan `node scripts/sync-github-project.mjs` dengan GitHub CLI yang memiliki izin `project`. Skrip membuat proyek publik **Myworkingtools · Roadmap** jika belum terhubung, lalu menambahkan Issue #1 sampai #6 yang belum ada. Skrip tidak mengubah visibilitas atau status pekerjaan pada proyek yang sudah ada.
