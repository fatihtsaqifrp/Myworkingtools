# Progres Audit dan Perluasan

Terakhir diperbarui: 2026-12-06 (Asia/Jakarta)

## Selesai

- Fase 0: fetch berhasil; baseline branch/commit ditetapkan; tidak ada perubahan lokal yang belum di-push; 200 screenshot disimpan lokal dan artefak di-ignore.
- Capture baseline diulang dari build v1.0.2.22 dengan seed kutipan deterministik.
- `npm ci` dan baseline `npm run build` selesai dengan kode keluar 0.
- `docs/BASELINE.md`, `docs/INVENTORY.md`, `docs/UI-CHANGELOG.md`, `docs/AUDIT.md`, dan `docs/KEY-USAGE.md` dibuat sebagai catatan awal.
- Pemeriksaan API lokal tanpa key: `/api/health` memberi 200; endpoint AI, OCR/cloud opsional memberi pesan konfigurasi 503; job ID tidak dikenal memberi 404.
- Batas laju `/api/ai/relationship`: lima respons 503 karena key kosong, request keenam dari IP uji yang sama mendapat 429. GET job dan POST cancel untuk job yang tidak dikenal memberi 404; polling job aktif/expiry belum teruji.
- `node --test tests/*.test.mjs`: lulus 20/20.
- Setelah penambahan smoke tests alat PDF/Office: `npm run build` lulus (peringatan chunk >500 KB masih ada) dan `node --test tests/*.test.mjs` lulus 20/20.
- `npm run dev -- --host 127.0.0.1`: halaman Vite merespons HTTP 200.
- Smoke Playwright Merge PDF dan Kalkulator Ilmiah berjalan dua kali; output PDF diparse ulang dan nilai kalkulator diverifikasi. Cakupan tiap skenario tercatat di `docs/AUDIT.md`.
- Smoke Excel/CSV Merger berjalan dua kali; file XLSX keluaran dibuka ulang, jumlah baris, deduplikasi, dan normalisasi kapitalisasi diverifikasi.
- Fixture sintetis dibuat dan format utama parse ulang; PDF terenkripsi dan HEIC tetap ⚠️.
- `npm audit`: 12 advisori (1 Critical, 6 High, 5 Moderate); perbaikan rantai produksi/toolchain belum diterapkan.
- `node tests/server-ai-smoke.mjs`: mock AI API lulus untuk key kosong, invalid, 429, fallback model, polling job, serta redaksi key di respons dan log.
- Theme admin UI smoke lulus dalam bahasa Indonesia dan Inggris dengan API server berjalan tanpa `THEME_ADMIN_KEY`; pesan setup tampil sesuai terjemahan.
- Bulk Image Optimizer smoke lulus dua kali dengan fixture PNG/JPG/WebP; signature output valid, tetapi isi visual, file salah, batas ukuran, dan pembatalan belum diuji.
- QR/Barcode Generator smoke lulus dua kali untuk jenis QR dan Code 128; kedua output dibuka ulang sebagai PDF. Impor tabel dan pemindaian kode belum diuji.
- DOCX Mail Merge smoke lulus dua kali; ZIP hasil dibuka ulang dan kedua dokumen berisi field yang cocok dengan baris CSV sintetis.
- Batch Split PDF smoke lulus dua kali; PDF hasil dalam ZIP dibuka ulang dan jumlah halaman sesuai rentang yang diminta.
- Atur & Gabungkan Halaman PDF smoke lulus dua kali; hasil dibuka ulang dengan 24 halaman, halaman yang dihapus hilang dan rotasi halaman tersimpan.
- Crop PDF smoke lulus dua kali; PDF hasil dibuka ulang dengan 25 halaman dan CropBox lebih kecil dari MediaBox setelah margin diubah.
- Sign & Stamp PDF smoke lulus dua kali untuk cap teks; hasil dibuka ulang dengan semua halaman dan konten tertanam. Mode gambar/manual belum diuji.
- Batch Compress PDF smoke lulus dua kali; output scan PDF dibuka ulang dan ukuran halaman/jumlah halaman cocok. Keterbacaan visual dan manfaat pengurangan ukuran belum dinilai.
- Gambar↔PDF smoke lulus dua kali untuk dua arah: PDF A4 2 halaman, dan ZIP hasil ekstraksi berisi JPEG valid. Format salah/batas/pembatalan belum diuji.
- Watermark & Nomor Halaman smoke lulus dua kali; output dibuka ulang dengan 25 halaman dan konten watermark/nomor tertanam. Posisi visual dan skenario error belum diuji.
- P0 redaksi PDF diperbaiki: teks sintetis pada area sensor tidak dapat diekstrak dari output, diuji pada dev dan build produksi. Empat screenshot layar awal Protect PDF sama persis dengan baseline (desktop/mobile, terang/gelap); full protocol cek kedua dan kasus error belum lengkap.
- OCR UI di build produksi diuji dua kali tanpa key; pesan setup jelas. Ditemukan P1: file dikirim ke pihak ketiga setelah tombol mulai tanpa persetujuan eksplisit; layanan nyata/fallback lokal belum diuji.
- AI Research Studio pada build produksi tanpa Gemini key: impor PDF diekstrak lokal dan tidak mengirim request sampai pengguna meminta rangkuman; error setup jelas. Peringatan data sensitif dan lima mode lain belum diverifikasi.
- `npm ci`, build produksi, dan unit test: berhasil; 20/20 unit test lulus. Build memberi peringatan chunk >500 KB; `npm audit` tetap 12 advisori (1 critical, 6 high, 5 moderate).
- Production route smoke membuka 48/48 entri katalog tanpa uncaught page error; tiga console 503 cocok dengan layanan cloud/OCR yang key-nya sengaja dikosongkan. Ini hanya bukti route terbuka, bukan bukti fungsi.
- AI Research Studio produksi diuji lagi dengan `GEMINI_RESEARCH_API_KEY` sintetis dan upstream Gemini mock: rangkuman sukses, satu job dibuat/dipoll, output tampil, dan tidak ada panggilan Google nyata.
- API key eksternal diuji pada build produksi memakai key sintetis dan `tests/mock-third-party-fetch.mjs`: OCR.space menghasilkan teks mock; withoutBG kredit (42) dan PNG valid; CloudConvert kuota (17) dan PDF valid. Mock menolak seluruh host yang tidak tercantum, jadi tak ada panggilan ke penyedia sungguhan.
- Jalur AI produksi tambahan lulus dengan key sintetis: Split Bill mengurai bon sintetis; relationship, finance, dan similarity parafrase membuat job dan hasil dapat dipoll. AI Research UI sukses diuji terpisah dengan Gemini mock dan key sintetis.
- P1 privasi diperbaiki: OCR sekarang memerlukan checkbox persetujuan; AI Research memerlukan persetujuan eksplisit serta memperingatkan agar tidak mengirim data sensitif. Tes produksi membuktikan proses tertahan sebelum consent dan berjalan setelah consent.
- Regressi unit terbaru setelah perubahan consent: `node --test tests/*.test.mjs` lulus 20/20. Perbandingan screenshot Research Studio empat varian mencatat tinggi bertambah karena teks peringatan dan checkbox baru; tidak ada perubahan stylesheet/token. `docs/UI-CHANGELOG.md` mencatat sebab diff.

## Sedang dikerjakan

- Fase 1: audit penuh semua alat, state penyimpanan, endpoint, error/batas, i18n, a11y non-visual, serta protokol cek kedua belum selesai. P0 redaksi PDF dan tiga kelompok P1 (password admin tema, consent OCR, consent/peringatan AI Research) sudah diperbaiki. P1 fitur belum memiliki panduan/contoh dan belum lulus pengujian batas/error; dependensi juga masih punya advisori.

## Belum dikerjakan

- Audit perbandingan screenshot pascaperbaikan belum dimulai (belum ada perbaikan produk).
- Perbaikan temuan dan gerbang Fase 2.
- Gelombang 1, Gelombang 2, Gelombang 3.
- Verifikasi akhir dan push ke branch kerja.

## Langkah berikutnya

1. Lanjutkan smoke test produksi semua UI/API key lane dengan data sintetis; audit key mock tanpa koneksi asli.
2. Lengkapi uji alur, batas, error, pembatalan, bahasa ID/EN, mobile, storage/restore, kamera/format khusus, job expiry, dan screenshot pascaperbaikan.
3. Lengkapi/perbaiki temuan P0/P1 satu per satu, jalankan semua tes ulang, lalu nilai gerbang Fase 2. Tidak ada fitur Gelombang dimulai sebelum gate.

Belum ada fitur baru yang dimulai. Perbaikan produk menunggu penyelesaian audit Fase 1.
