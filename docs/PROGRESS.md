# Progres Audit dan Perluasan

Terakhir diperbarui: 2026-12-06 (Asia/Jakarta)

## Selesai

- Fase 0: fetch berhasil; baseline branch/commit ditetapkan; tidak ada perubahan lokal yang belum di-push; 196 screenshot disimpan lokal dan artefak di-ignore.
- Capture baseline diulang dari build v1.0.2.22 dengan seed kutipan deterministik.
- `npm ci` dan baseline `npm run build` selesai dengan kode keluar 0.
- `docs/BASELINE.md`, `docs/INVENTORY.md`, `docs/UI-CHANGELOG.md`, `docs/AUDIT.md`, dan `docs/KEY-USAGE.md` dibuat sebagai catatan awal.
- Pemeriksaan API lokal tanpa key: `/api/health` memberi 200; endpoint AI, OCR/cloud opsional memberi pesan konfigurasi 503; job ID tidak dikenal memberi 404.
- Batas laju `/api/ai/relationship`: lima respons 503 karena key kosong, request keenam dari IP uji yang sama mendapat 429. GET job dan POST cancel untuk job yang tidak dikenal memberi 404; polling job aktif/expiry belum teruji.
- `node --test tests/*.test.mjs`: lulus 20/20.
- `npm run dev -- --host 127.0.0.1`: halaman Vite merespons HTTP 200.
- Smoke Playwright Merge PDF dan Kalkulator Ilmiah berjalan dua kali; output PDF diparse ulang dan nilai kalkulator diverifikasi. Cakupan tiap skenario tercatat di `docs/AUDIT.md`.
- Fixture sintetis dibuat dan format utama parse ulang; PDF terenkripsi dan HEIC tetap ⚠️.
- `npm audit`: 12 advisori (1 Critical, 6 High, 5 Moderate); perbaikan rantai produksi/toolchain belum diterapkan.

## Sedang dikerjakan

- Fase 1: uji fungsional tiap alat, fixture, batas laju, skenario API berkunci, job polling/kedaluwarsa, serta smoke test penuh belum selesai. Audit statis key sudah dimulai; temuan hardcoded default `THEME_ADMIN_KEY` perlu diperbaiki.

## Belum dikerjakan

- Audit perbandingan screenshot pascaperbaikan belum dimulai (belum ada perbaikan produk).
- Perbaikan temuan dan gerbang Fase 2.
- Gelombang 1, Gelombang 2, Gelombang 3.
- Verifikasi akhir dan push ke branch kerja.

## Langkah berikutnya

1. Lengkapi fixture sintetis dan smoke test untuk tiap alat.
2. Jalankan uji Fase 1 termasuk endpoint dengan mock key, batas laju, dan job; perbarui tabel temuan berdasarkan bukti.
3. Setelah audit penuh selesai, perbaiki temuan berurutan P0/P1/P2 dan jalankan gerbang Fase 2.

Belum ada fitur baru yang dimulai. Perbaikan produk menunggu penyelesaian audit Fase 1.
