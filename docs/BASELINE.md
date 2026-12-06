# Baseline UI dan Git

## Baseline Git

- Tanggal: 2026-12-06 (Asia/Jakarta)
- Branch: `main`
- Commit baseline yang sudah di-push (`origin/main`): `2776897f13fc181a0c3bf7830bd4ed126eed163f`
- `HEAD` lokal saat pemeriksaan: `2776897f13fc181a0c3bf7830bd4ed126eed163f`
- `git fetch origin`: berhasil.
- Perubahan lokal sebelum audit: tidak ada.
- `npm ci`: berhasil.
- `npm run build`: berhasil; Vite melaporkan beberapa chunk hasil minifikasi lebih dari 500 kB.

## Baseline screenshot

Status: baseline screenshot tersedia di `test-artifacts/baseline-ui/` (200 PNG: dashboard, 48 entri alat katalog, dan Friendship Tracker tersembunyi, masing-masing pada desktop 1280px dan mobile 360px, mode terang dan gelap). Tema musiman yang aktif saat pengambilan adalah Natal. Runner `scripts/capture-baseline-ui.mjs` memakai Playwright dan build produksi; `Math.random` dibuat deterministik supaya kutipan acak stabil. Build yang direkam memakai nomor versi dari commit baseline, bukan nomor versi branch kerja.

`test-artifacts/` ditambahkan ke `.gitignore`. Empat variasi mode/ukuran mencatat 503 dari `/api/withoutbg/credits` (dua pemanggilan) dan `/api/cloudconvert/quota` (satu pemanggilan), sesuai layanan yang tidak memiliki key pada lingkungan lokal. Rinciannya tersimpan di `console-errors.json`. Ini menjadi temuan untuk audit layanan opsional; capture berhasil, namun pemeriksaan console belum bersih.

## Build baseline

Perintah `npm run build` menghasilkan bundle produksi dari commit baseline dan selesai dengan kode keluar 0. Screenshot adalah baseline build lokal pada commit yang sama. Kesetaraan terhadap UI deployment belum dibandingkan karena deployment tidak diakses.
