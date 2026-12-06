# Audit UX dan Fungsi

Tanggal mulai: 2026-12-06 (Asia/Jakarta). Baseline kode: `2776897f13fc181a0c3bf7830bd4ed126eed163f`.

## Ringkasan

- Build produksi baseline: ✅ `npm run build` selesai dengan kode keluar 0.
- Dev server: ✅ `npm run dev -- --host 127.0.0.1` aktif dan mengembalikan HTTP 200 pada `/`.
- Unit tests yang sudah ada: ✅ `node --test tests/*.test.mjs` lulus 20/20.
- API tanpa key: ✅ `/api/health` 200; endpoint OCR, Split Bill, background removal, konversi cloud, empat endpoint AI dan dua cek kredit layanan opsional memberi 503 dengan pesan. Batas per IP: 5 respons konfigurasi lalu respons ke-6 mendapat 429 pada endpoint relationship. Poll/cancel ID job tidak dikenal memberi 404; job hidup dan expiry belum diuji.
- API AI dengan mock: ✅ key kosong 503; key invalid 403 dan kuota 429 berubah menjadi job gagal tanpa membocorkan key; 503 upstream mencoba model kedua; job sukses dapat dipoll; stderr/stdout server tidak memuat key mock. Perintah: `node tests/server-ai-smoke.mjs`.
- Fixture sintetis: PDF teks/scan/25 halaman, PNG/JPG/WebP, XLSX kecil/berantakan/5.000 baris, CSV kecil/besar, DOCX, audio/video WebM, dan file salah format berhasil dibuat dan beberapa format dibuka ulang/parse. Hasil ini belum menjalankan alur UI alat.
- Baseline screenshot: ✅ 48 entri katalog + dashboard + Friendship Tracker tersembunyi (200 PNG), desktop/mobile, terang/gelap. Ini membuktikan halaman dapat diambil, bukan alur alat.
- Pemeriksaan browser: ⚠️ terdapat HTTP 503 saat UI memeriksa kredit withoutBG dan CloudConvert tanpa key konfigurasi. Rincian ada di `test-artifacts/baseline-ui/console-errors.json`.
- Uji alur alat dengan fixture, input salah/kosong, batas file, batal, pengulangan, bahasa, backup/restore, dan pembukaan ulang hasil: belum dijalankan.
- P0 terkonfirmasi: 0. P1 terkonfirmasi: 8 kelompok; 1 sudah diperbaiki (default password admin tema), 7 masih terbuka (advisori dependensi; Merge PDF, Kalkulator Ilmiah, Excel/CSV Merger, Bulk Image Optimizer, QR/Barcode Generator, dan Mail Merge belum memiliki contoh dan langkah 1–2–3). P2 terkonfirmasi: belum dinilai. Gerbang belum lulus; inventaris uji masih belum lengkap.
- Tidak ada skrip lint di `package.json`; `npm run build` menjalankan TypeScript build-check, bukan lint. Tes otomatis yang tersedia hanya mencakup games, OCR, backup dan utilitas terkait; tidak ada smoke test alur alat.
- Tidak ada alat yang diberi status ✅ sebelum dua cek end-to-end lulus.

## Daftar uji

| Alat | Tujuan jelas? | Alur (langkah) | Berfungsi? (hasil uji) | Masalah UX | Masalah teknis | Keparahan | Perbaikan |
|---|---|---|---|---|---|---|---|
| Super Merge PDF | ✅ Judul dan tujuan satu kalimat terlihat | Pilih file → gabungkan; urutan manual dijelaskan | ✅ Dua run (desktop terang dan mobile gelap); output dibuka ulang dan berisi 26 halaman sesuai (1 + 25). Empty state tidak menampilkan tombol proses | P1: tidak ada tombol contoh dan panduan langkah 1–2–3 terlihat | File salah, batas ukuran, batal, EN dan error console belum diuji | P1 | Tambah tombol contoh serta petunjuk memakai pola/kelas yang sudah ada; lalu uji format salah, batal, 360px, EN dan ulangi dua cek |
| Batch Split PDF | Belum dinilai | Belum diuji | ⚠️ Belum diuji dengan fixture | Belum dinilai | Belum dinilai | — | Belum ditetapkan |
| Atur & Gabungkan Halaman PDF | Belum dinilai | Belum diuji | ⚠️ Belum diuji dengan fixture | Belum dinilai | Belum dinilai | — | Belum ditetapkan |
| Crop PDF | Belum dinilai | Belum diuji | ⚠️ Belum diuji dengan fixture | Belum dinilai | Belum dinilai | — | Belum ditetapkan |
| Sign & Stamp PDF | Belum dinilai | Belum diuji | ⚠️ Belum diuji dengan fixture | Belum dinilai | Belum dinilai | — | Belum ditetapkan |
| Batch Compress PDF | Belum dinilai | Belum diuji | ⚠️ Belum diuji dengan fixture | Belum dinilai | Belum dinilai | — | Belum ditetapkan |
| Gambar ke PDF / PDF ke gambar | Belum dinilai | Belum diuji | ⚠️ Belum diuji dengan fixture | Belum dinilai | Belum dinilai | — | Belum ditetapkan |
| Watermark & Nomor Halaman | Belum dinilai | Belum diuji | ⚠️ Belum diuji dengan fixture | Belum dinilai | Belum dinilai | — | Belum ditetapkan |
| Protect & Redact PDF | Belum dinilai | Belum diuji | ⚠️ Belum diuji dengan fixture | Belum dinilai | Belum dinilai | — | Belum ditetapkan |
| OCR PDF / gambar | Belum dinilai | Belum diuji | ⚠️ Belum diuji; perlu OCR_SPACE_API_KEY untuk layanan | Belum dinilai | Layanan eksternal tidak diuji | — | Uji fallback lokal dan layanan dengan key uji |
| Excel & CSV Merger | ✅ Judul dan tujuan satu kalimat jelas | Pilih file → opsional baca kolom → gabungkan/unduh | ✅ Dua run; output XLSX dibuka ulang dan berisi 3 baris, lalu deduplikasi + kapitalisasi menghasilkan 2 baris benar pada 360px/dark | P1: tidak ada contoh sekali klik dan langkah 1–2–3 | Format salah, batas 100 MB/250.000 baris, batal, EN dan salin hasil belum diuji | P1 | Tambah contoh dan petunjuk yang terlihat; uji format/batas/batal dan bahasa |
| Bulk Image Optimizer | ✅ Judul dan deskripsi tujuan terlihat | Pilih gambar → atur ukuran/kualitas/watermark → kompres dan unduh | ⚠️ Cek pertama lulus dua kali dengan PNG/JPG/WebP; signature ketiga output valid dan tidak ada page error. Cek kedua dari build produksi belum dilakukan. Perintah: `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=... node tests/image-optimizer-smoke.mjs` | P1: tidak ada tombol contoh dan panduan langkah 1–2–3 | Format salah, batas ukuran, batal, pengulangan di EN, dan isi gambar hasil belum diuji | P1 | Tambah contoh dan langkah memakai pola UI yang sudah ada; uji format/batas/batal dan buka ulang hasil visual |
| QR & Barcode Generator | ✅ Judul dan deskripsi tujuan terlihat | Tulis nilai per baris atau impor tabel → pilih QR/barcode → buat PDF | ⚠️ Cek pertama lulus dua kali (QR dan barcode); kedua file dibuka ulang sebagai PDF satu halaman dan tidak ada page error. Cek kedua dari build produksi belum dilakukan. Perintah: `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=... node tests/code-generator-smoke.mjs` | P1: belum ada tombol contoh dan langkah 1–2–3 yang menjelaskan isi nilai/perbedaan jenis kode | File salah, batas 500 nilai, batal, dan impor XLSX/CSV belum diuji | P1 | Tambah contoh/langkah dengan pola UI yang ada; uji impor, format/batas, batal dan pemindaian kode hasil |
| DOCX Mail Merge | ✅ Judul dan tujuan satu kalimat terlihat | Pilih template DOCX + CSV/Excel → baca kolom → pilih nama file opsional → buat ZIP | ⚠️ Cek pertama lulus dua kali; ZIP dibuka ulang, kedua DOCX valid dan field Nama/Divisi cocok dengan baris. Cek kedua dari build produksi belum dilakukan. Perintah: `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=... node tests/mail-merge-smoke.mjs` | P1: belum ada tombol contoh atau panduan 1–2–3 yang membantu membuat tag seperti `{Nama}` | File salah, batas baris/ukuran, tag tidak cocok, batal, EN, dan file XLSX belum diuji | P1 | Tambah contoh/langkah dengan pola UI yang ada; uji format/batas/error/batal, XLSX, dan cek kedua |
| Audio & Video Tools | Belum dinilai | Belum diuji | ⚠️ Belum diuji; fixture media belum disiapkan | Belum dinilai | Belum dinilai | — | Siapkan fixture audio/video singkat |
| Hapus latar foto | Belum dinilai | Belum diuji | ⚠️ Belum diuji; mode cloud memberi 503 tanpa key | Belum dinilai | `/api/withoutbg/credits` HTTP 503 tanpa key | P1 kandidat, belum dikonfirmasi alur fallback | Uji fallback lokal dan pesan UI saat key tidak ada |
| OCR gambar massal | Belum dinilai | Belum diuji | ⚠️ Belum diuji; perlu OCR_SPACE_API_KEY | Belum dinilai | Layanan eksternal tidak diuji | — | Uji dengan key uji dan respons gagal |
| Kalkulator ilmiah | ✅ Judul dan tujuan satu kalimat terlihat (judul UI berbahasa Inggris pada mode ID) | Masukkan ekspresi → Hitung; DEG/RAD tersedia | ✅ Dua run (desktop terang dan mobile gelap): `sin(30) + 2^3` memberi 8.5; ekspresi salah memberi pesan; AC mengosongkan input | P1: tidak ada tombol contoh atau langkah 1–2–3 | Bahasa EN, salin hasil, riwayat reload dan console belum diuji | P1 | Tambah contoh dan panduan langkah dengan pola yang ada; lengkapi uji EN dan perilaku hasil |
| Mini Games | Belum dinilai | Belum diuji | ⚠️ Belum diuji alur permainan | Belum dinilai | Belum dinilai | — | Belum ditetapkan |
| Photobox | Belum dinilai | Belum diuji | ⚠️ Belum diuji; memerlukan kamera untuk jalur kamera | Belum dinilai | Uji kamera manual diperlukan | — | Uji kamera dan jalur file manual |
| Pemendek Link | Belum dinilai | Belum diuji | ⚠️ Belum diuji terhadap API produksi lokal | Belum dinilai | Perlu verifikasi restart/TTL server | — | Belum ditetapkan |
| Konversi Dokumen | Belum dinilai | Belum diuji | ⚠️ Belum diuji; CloudConvert tidak dikonfigurasi | Belum dinilai | `/api/cloudconvert/quota` HTTP 503 tanpa key; `cloudconvert` menarik `ws` rentan memory exhaustion via `socket.io-client`; audit produksi melaporkan High | P1 | Uji konversi lokal dan fallback; perbarui rantai `ws` tanpa perubahan breaking lalu uji regresi |
| Office Suite | Belum dinilai | Belum diuji dengan DOCX/teks | ⚠️ Belum diuji dengan DOCX/teks | Belum dinilai | `pptxgenjs` menarik `image-size` rentan DoS pada parser JXL/HEIF/ICNS; audit produksi melaporkan High | P1 | Periksa jalur pemrosesan file dan upgrade/override kompatibel; jangan gunakan `npm audit fix --force` sebelum uji regresi |
| AI Research Studio | Belum dinilai | Belum diuji lewat UI | ⚠️ Endpoint diuji dengan mock (key kosong/invalid/429/fallback/poll); UI masih perlu uji | Persetujuan dan peringatan data sensitif belum diuji | Mock test lulus; job kedaluwarsa dan panggilan Gemini nyata belum diuji | — | Tambah verifikasi alur UI/persetujuan; uji expiry tanpa menunggu 10 menit memakai clock mock |
| Engineering Suite — Grafik Data | Belum dinilai | Belum diuji | ⚠️ Belum diuji dengan XLSX/CSV | Belum dinilai | Belum dinilai | — | Belum ditetapkan |
| Engineering Suite — Grafik & Rumus | Belum dinilai | Belum diuji | ⚠️ Belum diuji dengan contoh | Belum dinilai | Belum dinilai | — | Belum ditetapkan |
| Engineering Suite — Konversi Satuan | Belum dinilai | Belum diuji | ⚠️ Belum diuji dengan contoh | Belum dinilai | Belum dinilai | — | Belum ditetapkan |
| Engineering Suite — Kode & Data | Belum dinilai | Belum diuji | ⚠️ Belum diuji dengan payload | Belum dinilai | Belum dinilai | — | Belum ditetapkan |
| Engineering Suite — Diagram | Belum dinilai | Belum diuji | ⚠️ Belum diuji dengan template | Belum dinilai | Belum dinilai | — | Belum ditetapkan |
| Engineering Suite — Model 3D/CAD | Belum dinilai | Belum diuji | ⚠️ Belum diuji; fixture CAD belum dibuat | Belum dinilai | Belum dinilai | — | Siapkan fixture CAD sintetis |
| Engineering Suite — Oli & Pelumas | Belum dinilai | Belum diuji | ⚠️ Belum diuji | Belum dinilai | Sumber/perhitungan belum diverifikasi | — | Verifikasi referensi dan rentang |
| Engineering Suite — Aliran & Hidrolik | Belum dinilai | Belum diuji | ⚠️ Belum diuji | Belum dinilai | Sumber/perhitungan belum diverifikasi | — | Verifikasi rumus dan satuan |
| Engineering Suite — Panas & Pendingin | Belum dinilai | Belum diuji | ⚠️ Belum diuji | Belum dinilai | Sumber/perhitungan belum diverifikasi | — | Verifikasi rumus dan satuan |
| Engineering Suite — Balok & Roda Gigi | Belum dinilai | Belum diuji | ⚠️ Belum diuji | Belum dinilai | Sumber/perhitungan belum diverifikasi | — | Verifikasi rumus dan batas pemakaian |
| Engineering Suite — Motor & Listrik | Belum dinilai | Belum diuji | ⚠️ Belum diuji | Belum dinilai | Sumber/perhitungan belum diverifikasi | — | Verifikasi rumus dan standar terkait |
| Engineering Suite — Sensor & Elektronika | Belum dinilai | Belum diuji | ⚠️ Belum diuji | Belum dinilai | Sumber/perhitungan belum diverifikasi | — | Verifikasi rumus dan satuan |
| Engineering Suite — Beton & Besi | Belum dinilai | Belum diuji | ⚠️ Belum diuji | Belum dinilai | Sumber/perhitungan belum diverifikasi | — | Verifikasi rumus dan sumber |
| Kalkulator Hidrolik | Belum dinilai | Belum diuji | ⚠️ Belum diuji dengan contoh | Belum dinilai | Belum dinilai | — | Belum ditetapkan |
| Buka Excel & Grafik | Belum dinilai | Belum diuji | ⚠️ Belum diuji dengan workbook | Belum dinilai | Belum dinilai | — | Belum ditetapkan |
| Alat Bantu Klinis — Cairan & Diare | Belum dinilai | Belum diuji | ⚠️ Belum diuji terhadap contoh klinis tervalidasi | Belum dinilai | Akurasi klinis belum diverifikasi independen | — | Review tiap rumus dan referensi |
| Alat Bantu Klinis — Obstetri | Belum dinilai | Belum diuji | ⚠️ Belum diuji terhadap contoh tervalidasi | Belum dinilai | Akurasi klinis belum diverifikasi independen | — | Review tiap rumus dan referensi |
| Alat Bantu Klinis — Emergency | Belum dinilai | Belum diuji | ⚠️ Belum diuji terhadap contoh tervalidasi | Belum dinilai | Akurasi klinis belum diverifikasi independen | — | Review tiap rumus dan referensi |
| Alat Bantu Klinis — Status Gizi | Belum dinilai | Belum diuji | ⚠️ Belum diuji terhadap contoh tervalidasi | Belum dinilai | Akurasi klinis belum diverifikasi independen | — | Review tiap rumus dan referensi |
| Alat Bantu Klinis — Dosis & Farmakologi | Belum dinilai | Belum diuji | ⚠️ Belum diuji terhadap contoh tervalidasi | Belum dinilai | Akurasi klinis belum diverifikasi independen | — | Review tiap rumus dan referensi |
| Alat Bantu Klinis — Fungsi Organ & Lab | Belum dinilai | Belum diuji | ⚠️ Belum diuji terhadap contoh tervalidasi | Belum dinilai | Akurasi klinis belum diverifikasi independen | — | Review tiap rumus dan referensi |
| Draft Logbook iLogbook | Belum dinilai | Belum diuji | ⚠️ Belum diuji; perlu workbook uji dan otomasi server | Persetujuan dan privasi belum diuji | Integrasi eksternal belum diuji | — | Uji workbook sintetis; jangan gunakan data pasien |
| Document Scanner | Belum dinilai | Belum diuji | ⚠️ Belum diuji; jalur kamera perlu manual | Belum dinilai | Izin kamera belum diuji | — | Uji kamera dan input file manual |
| Pelacak Siklus Menstruasi | Belum dinilai | Belum diuji | ⚠️ Belum diuji persistensi/ICS/backup | Belum dinilai | Migrasi penyimpanan belum diaudit | — | Uji reload, ekspor, backup/restore |
| Keuangan Pribadi | Belum dinilai | Belum diuji | ⚠️ Belum diuji IndexedDB/backup/laporan | Belum dinilai | Migrasi data belum diaudit | — | Uji dengan profil sintetis; reload dan restore |
| Keuangan Perusahaan | Belum dinilai | Belum diuji | ⚠️ Belum diuji IndexedDB/backup/laporan | Belum dinilai | Migrasi data belum diaudit | — | Uji jurnal dengan fixture sintetis |
| Bagi Tagihan | Belum dinilai | Belum diuji | ⚠️ Belum diuji; perlu OCR/Gemini key | Persetujuan dan peringatan data belum diverifikasi | Tanpa key belum diuji | — | Gunakan bon sintetis dan mock layanan |
| AI Keuangan | Belum dinilai | Belum diuji | ⚠️ Belum diuji; perlu key Gemini | Persetujuan dan minimisasi data belum diverifikasi | Job/key lane belum diverifikasi | — | Mock endpoint dan telaah payload |
| Friendship Tracker | Belum dinilai | Belum diuji | ⚠️ Belum diuji reload/backup/AI | Tersembunyi dari katalog; tujuan akses belum diuji pemula | Persistensi/privasi belum diuji | — | Uji akses, storage, dan persetujuan AI |
| Backup lokal | Belum dinilai | Belum diuji | ⚠️ Belum diuji restore pada profil kosong | Belum dinilai | Cakupan skema belum diaudit | — | Uji backup/restore lintas semua penyimpanan |
| Tema musiman, i18n, PWA | Belum diuji penuh | Belum diuji penuh | ✅ Theme API mock: tanpa key 503; key salah 401; key terkonfigurasi 200; modal UI menampilkan pesan dalam ID/EN | Peringatan setup diterjemahkan ID/EN; bahasa lain belum diuji | P1 fixed: password default dihapus; tes regresi memastikan `fatih2026` tidak lagi mengubah tema | P1 fixed | Pertahankan key admin hanya di server; uji jalur deployment |
| Toolchain/build | Belum dinilai | Belum diuji lint/typecheck terpisah | ⚠️ Build lulus; tes lama lulus, tetapi advisori dependensi belum diperbaiki | — | `npm audit`: 1 Critical `cross-spawn` (Windows command/argument injection), 6 High, 5 Moderate; termasuk PWA/workbox, image-size, ws, minimatch, terser | P1 | Tinjau jalur terpapar dan perbarui versi aman tanpa menurunkan versi fitur secara paksa; ulangi `npm ci`, build dan tes |

## Keputusan dan asumsi

- Capture screenshot tidak mengirim file pengguna dan seluruh screenshot lokal di-ignore.
- 503 untuk cek kredit layanan cloud terjadi pada server lokal tanpa konfigurasi key. Belum dinilai sebagai bug produk sebelum alur fallback dan pesan UI diuji.
- Tidak ada perbaikan produk sebelum daftar skenario uji dan tingkat keparahan dikonfirmasi dengan pengujian nyata.
