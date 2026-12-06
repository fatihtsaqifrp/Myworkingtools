# Aturan Git dan Versi

Gunakan branch `feat/...` atau `fix/...`; jangan rebase/force-push histori yang sudah dipublikasikan. Setelah clone jalankan `npm install` dan `npm run setup:hooks`.

Versi empat angka mengikuti `major.category.module.update`. Commit biasa menaikkan `update`. Perubahan alat kecil: `APP_VERSION_BUMP=module git commit -m "..."`; kategori/gelombang: `category`; perubahan arsitektur besar: `major`. Hook mengubah versi aplikasi, memberi prefix `[vX.X.X.X]`, dan mencatat hash/tanggal/pesan commit ke `CHANGELOG.md`.

Jalankan `npm run build`, stage perubahan `CHANGELOG.md` yang dibuat hook, lalu merge ke `main` dan push dengan `git push origin main` untuk auto-deploy Render. Jangan memakai `--no-verify` kecuali darurat; jika terpaksa, pulihkan versi dan changelog manual.

Panduan lengkap dan contoh perintah ada di bagian “Alur Kerja Git, Aturan Push & Konvensi Versi” dalam [README](https://github.com/fatihtsaqifrp/Myworkingtools/blob/main/README.md).

Untuk Wiki dan roadmap: login dengan `gh auth login`; setelah halaman awal Wiki dibuat di GitHub satu kali, jalankan `npm run wiki:sync` dan `npm run github:roadmap`. Sinkronisasi issue melewati judul yang sudah ada.
