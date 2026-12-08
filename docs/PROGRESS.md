# Progres Audit dan Perluasan

Terakhir diperbarui: 2026-12-08 (Asia/Jakarta)

## Gelombang 1: Pembuat Password

- Spesifikasi dibuat di `docs/specs/password-generator.md` sebelum implementasi.
- Alat lokal terdaftar pada dashboard, pencarian ID/EN, lazy-load, dan format metadata. Password memakai Web Crypto + rejection sampling, tidak pernah disimpan atau dikirim, dapat disalin/diunduh, dan reset menghapus state.
- Unit tests lulus 5/5; keseluruhan 32/32. Production UI smoke lulus pada profil browser baru di lebar 360 px, termasuk clipboard, isi unduhan, reset dan pencarian ID/EN. Build produksi lulus.
- Perubahan UI hanya menambah layar alat; tidak ada stylesheet/token/layout bersama berubah. Cek kedua `npm ci`, build ulang, unit 32/32, smoke pada profil fresh, serta lebar 360/1280 px selesai. Baseline dashboard desktop/mobile dibandingkan: pola tampilannya sama dan jumlah kartu kategori Lainnya bertambah satu (yang diharapkan). Layar alat baru tidak punya baseline lama; screenshot desktop/mobile sudah diinspeksi dan tersimpan lokal di `test-artifacts/password-generator-check/`.

## Infrastruktur Gemini 6 lane

- Menambahkan resolver server untuk lane `receipt`, `research`, `similarity`, `tools`, `media`, dan `fallback`. Endpoint aktif diarahkan ke lane sesuai fungsi; lane tools/media siap dipakai fitur berikutnya.
- Failover hanya menuju lane fallback. Key kosong langsung mencoba fallback; respons 429/kuota dan 503 memulai cooldown eksponensial 60 detik–10 menit. Antrean tiap lane membatasi dua pemrosesan bersamaan dan delapan antrean.
- `/api/health` memberi `ai: ok|degraded` dan status lane tanpa menampilkan secret. Model default mempertahankan model yang sebelumnya dipakai tiap lane; `GEMINI_MODEL` dan `GEMINI_MODEL_<LANE>` dapat override.
- `render.yaml`, `.env.example`, README, serta docs deployment/API/key usage mencantumkan nama key dan aturan penyimpanan.
- Verifikasi mock otomatis mencakup key invalid, lane tanpa key, failover 503 dan 429, fallback habis, cooldown, `retryAfter`, serta health redacted. Provider Gemini nyata belum dites dengan secret produksi; setelah key dipasang, cek status dan akses/kuota Render tanpa mengirim data pribadi.

## Fitur baru

- Kartu Belajar & Kuis dan Spin Wheel tersedia di menu Pendidikan. Kartu mendukung tulis satuan atau tempel banyak pertanyaan, mode belajar, kuis pilihan ganda, simpan lokal tervalidasi/backup, serta impor-ekspor JSON. Roda memilih acak dari 2–16 pilihan dan menjelaskan bahwa opsi duplikat menambah peluang. Utility/backup 14/14, build, browser ID/EN mobile/desktop, tambah/edit/hapus, bulk input dan round-trip JSON, sesi belajar, kuis 5 soal, serta posisi roda sesuai hasil lulus tanpa page error.
- UX Engineering: pencarian untuk 13 alat di dalam suite, keadaan kosong saat pencarian tidak cocok, panduan per alat yang menjelaskan kegunaan, langkah, hasil, dan batas asumsi. Semua 13 modul dibuka di browser; pencarian motor, hasil kalkulasi, layout 360 px, dan error halaman diverifikasi.
- Catatan Harian Menstruasi: pengguna dapat memilih tanggal kalender, mencatat perdarahan harian (termasuk tidak ada), gejala, dan catatan. Data lokal berversi ikut backup; ekspor/impor `.ics` mencakup jurnal harian. Rentang siklus lama tetap terpisah untuk analisis. Unit 11/11, build produksi, serta browser smoke simpan/muat ulang, ekspor-impor `.ics`, lebar 360 px, dan tanpa page error lulus.
- Invoice & Kwitansi di kategori Keuangan: nomor otomatis, penjual/pembeli, item/diskon/pajak, aturan pembulatan tampil, draft lokal ikut backup, unggah logo/TTD terbatas, placeholder meterai fisik, PDF A4. Unit PDF/schema 4/4 (termasuk multi-halaman dengan logo/TTD), backup, build, seluruh suite 76/76, dan smoke ID/EN menguji total, PDF invoice+kwitansi, restore draf, mobile/desktop, tanpa external request/page errors lulus. Printer fisik dan pembaca layar belum diuji.
- PDF Metadata Viewer & Sanitizer memakai tab pada alat `Sensor atau buka PDF`: tampilkan Info dictionary umum dan keberadaan XMP, hapus metadata umum/XMP dari salinan lokal, baca ulang keluaran, dan pertahankan halaman. Install bersih 733 paket/0 advisori, full suite 77/77, build, dan smoke browser ID/EN 360/1280 px tanpa error/request eksternal lulus. Tanda tangan digital bisa batal; metadata di lampiran tertanam/nonstandar tidak dijamin terhapus.
- Pengacak Kelompok & Undian muncul di kategori Pendidikan: tempel atau impor CSV/XLSX, bagi seimbang, seed deterministik atau acak kriptografis, ekspor CSV/JSON, tanpa penyimpanan. Clean install 733 paket/0 advisori, build, 71/71 unit, smoke Wave 1, dan smoke fitur ID/EN untuk seed repeat, CSV/XLSX, 360/1280 px, tanpa external request/page errors lulus. Dashboard dibanding baseline; hanya satu kartu kategori Pendidikan yang ditambahkan.
- Pustaka Template Dokumen di Office Suite → Docs: enam template Indonesia, pengisian placeholder, contoh, editor template, versi tersimpan lokal, impor/ekspor JSON, dan ekspor hasil DOCX/Markdown/cetak-PDF. Clean install 733 paket/0 advisori, build, 67/67 unit, browser smoke ID/EN, generate/sanitasi/DOCX/Markdown/persistensi lulus; printer PDF tetap perlu uji manual browser/perangkat.
- Dashboard discovery: menu Favorit khusus dengan empty state, maksimal 8 alat terakhir, saran Mode Profesi yang tidak menyembunyikan alat, dan command palette fuzzy ID/EN (Ctrl/Cmd+K; kolom pencarian membuka palette di perangkat sentuh). Preferensi lokal tervalidasi dan ikut backup. Browser ID/EN menguji tambah/hapus favorit, menu kosong, serta lebar/tinggi kartu seragam di 360/1440 px. Screenshot dashboard bersih dibanding baseline; tema dan warna lama tetap sama.
- Konversi Satuan Laboratorium: tersedia di Kesehatan → Fungsi Organ & Lab. Mendukung glukosa, kreatinin, kolesterol total, hemoglobin, dan HbA1c; rumus serta sumber tampil, data tidak disimpan. Unit test angka acuan 2/2 dan build lulus; production browser smoke awal diuji ID/mobile serta contoh glukosa dan HbA1c. Cek bersih kedua dan perbandingan dashboard masih belum dilakukan.

- Gelombang 1: Pembuat Password dan Kalkulator Usia sudah tersedia di menu Lainnya. Pembuat Password memakai Web Crypto; Kalkulator Usia menghitung usia kalender, total hari, dan ulang tahun berikutnya secara lokal.
- Kalkulator Usia: spec dibuat sebelum kode; `npm ci` bersih, unit test, production UI smoke ID/EN, clipboard/unduhan/reset, layout 360/1280 px, dan build lulus. Screenshot alat baru diinspeksi; tidak ada baseline lama untuk dibandingkan.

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
- Dependency security: setelah `npm ci`, `npm audit` penuh dan `npm audit --omit=dev` sama-sama 0 vulnerabilities menggunakan overrides transitive yang kompatibel; tidak memakai `--force` atau downgrade paket utama. Build produksi dan unit tests 20/20 kembali lulus; chunk >500 kB masih menjadi P2 performa.
- Cek ulang pada build produksi pasca-`npm ci`: 14 smoke alur inti (Merge, Calculator, Spreadsheet, image optimizer, QR/barcode, Mail Merge, Split/Organize/Crop/Sign/Compress/Image↔PDF/Watermark/Redaction) lulus, hasil file diperiksa oleh skrip. Catalog route 48/48, API AI mock, health/short-link/unknown-job/iLogbook, dan PPTX dengan gambar lulus. Protokol cek kedua independen penuh masih belum lulus untuk alat-alat ini.
- `docs/VERIFICATION.md` ditambahkan sebagai bukti terpusat berisi perintah, hasil produksi, mock key, dan daftar manual yang belum dilakukan. Gate Fase 2 tetap belum lulus.
- Super Merge P1 UX ditangani: panduan langkah 1–2–3 ID/EN dan contoh dua PDF sintetis ditambahkan. Production smoke memastikan PDF contoh dua halaman valid, fixture merge 26 halaman lulus dua kali, serta tidak ada page error. Screenshot empat varian dibandingkan; diff konten yang diharapkan dijelaskan di UI changelog.
- Batch Split P1 UX ditangani: panduan ID/EN dan contoh PDF 6 halaman dengan rentang 2–4 ditambahkan. Build produksi mengeluarkan ZIP berisi PDF 3 halaman; fixture normal lulus dua kali. Empat screenshot dibandingkan dan dicatat. Input salah/batas/cancel masih perlu diuji.
- Crop PDF P1 UX ditangani: panduan ID/EN dan contoh satu halaman dengan margin 10% ditambahkan. Hasil produksi dibuka ulang, CropBox lebih kecil, fixture 25 halaman lulus dua kali. Empat screenshot dibandingkan; file salah/margin ekstrem/cancel belum diuji.
- Atur & Gabungkan Halaman PDF P1 UX ditangani: panduan ID/EN dan contoh empat halaman ditambahkan. Output contoh diuji setelah putar/hapus (3 halaman), fixture 25 halaman lulus dua kali; screenshot empat varian dicatat. Tambah file/drag order/error/cancel masih belum diuji.
- Batch Compress PDF P1 UX ditangani: panduan ID/EN, contoh scan, dan penjelasan teks menjadi tak dapat dicari ditambahkan. Contoh dan fixture produksi lulus; screenshot empat varian dicatat. Ukuran/mutu visual belum dinilai dan tetap terbuka.
- Sign & Stamp PDF P1 UX ditangani: panduan ID/EN dan contoh cap teks sintetis ditambahkan. Production smoke membuka ulang PDF contoh dan menjalankan fixture 25 halaman dua kali; empat screenshot baseline dibandingkan. Mode manual/gambar dan posisi visual masih perlu diuji.
- Watermark PDF P1 UX ditangani: panduan dan contoh dua halaman ditambahkan; smoke produksi contoh plus fixture 25 halaman dua run lulus. Gambar↔PDF P1 UX ditangani: kedua tab mendapat contoh masing-masing; smoke produksi menguji contoh dan fixture dua arah, serta screenshot empat varian dibandingkan.
- Protect & Redact PDF kini menjelaskan batas halaman pertama, dampak rasterisasi, dan menyediakan contoh teks sintetis dalam ID/EN. Smoke produksi membuktikan string rahasia contoh tidak dapat diekstrak dari hasil. Posisi overlay visual dan skenario error/cancel masih terbuka.
- Bulk Image Optimizer kini memiliki instruksi ID/EN dan contoh PNG yang dibuat di browser. Smoke produksi lulus untuk contoh dan fixture PNG/JPG/WebP. Diperbaiki bug validasi form yang sebelumnya tetap meminta file meski contoh sudah dipilih.
- Kalkulator Ilmiah kini punya langkah ID/EN dan tombol contoh. Production smoke membuktikan contoh `sin(30) + 2^3` menghasilkan 8.5 serta tes invalid/reset lulus dua kali pada desktop/mobile. Screenshot pascaperubahan belum dibandingkan.
- Excel & CSV Merger kini memiliki panduan dan dua CSV contoh dengan satu baris duplikat. Production smoke membaca ulang XLSX dan memverifikasi deduplikasi menjadi tiga nama yang tepat; fixture normal juga lulus dua kali.
- QR & Barcode Generator kini menjelaskan perbedaan QR dan Code 128 serta memiliki contoh tautan dan nomor produk. Production smoke menghasilkan contoh QR dan fixture QR/barcode sebagai PDF valid. Pemindaian fisik, impor daftar, serta batas/error masih terbuka.
- DOCX Mail Merge kini menjelaskan tag `{NamaKolom}` dan menyediakan contoh template Word + CSV sintetis. Production smoke membuka ZIP dan dua DOCX hasil lalu memeriksa nilai personalisasi; fixture normal lulus dua kali.
- OCR kini memiliki panduan ID/EN dan contoh struk PNG sintetis yang dibuat lokal. Production UI smoke dengan `OCR_SPACE_API_KEY` sintetis + mock memastikan consent tetap wajib, contoh dan PDF menghasilkan respons mock, serta tidak ada page error. Tidak ada panggilan provider nyata.
- AI Research Studio kini menerangkan langkah untuk enam mode dan menyediakan contoh catatan sintetis lokal. Production mock membuktikan tombol contoh tidak memanggil API dan rangkuman tetap menunggu consent, membuat job, dipoll, lalu menampilkan hasil. Lima mode lainnya belum diuji end-to-end.
- Perbandingan visual batch untuk delapan layar panduan P1 selesai: 32 screenshot production desktop/mobile dan terang/gelap dibanding baseline. Perubahan adalah copy/checkbox dan konten yang bergeser/bertambah tinggi di mobile; kontrol masih terlihat. Bukti lokal ada di `test-artifacts/audit/p1-guides-latest/` dan catatan `docs/UI-CHANGELOG.md`.
- Sweep privasi endpoint file menemukan OCR massal, penghapus latar cloud, CloudConvert, dan OCR dalam Konversi Dokumen belum mewajibkan checkbox khusus. Consent wajib kini diterapkan. Production mock membuktikan keempat jalur tidak mengunggah sebelum setuju dan dapat berjalan sesudah consent menggunakan key sintetis.
- Sweep endpoint Gemini menemukan analisis/forecast finansial dan similarity/paraphrase (termasuk mode otomatis) belum memiliki consent. Checkbox wajib ditambahkan; consent similarity hilang ketika isi dokumen berubah, dan AI hanya mengirim setelah consent. Build produksi lulus; UI request-spy khusus untuk temuan ini belum dijalankan.
- Regresi build v1.0.23.0 lulus: production build, 20/20 unit tests, npm audit penuh/produksi 0, dan route sweep 48/48 tanpa runtime error. Tiga console 503 berasal dari layanan cloud/OCR yang sengaja tanpa key.

## Sedang dikerjakan

- Fase 1: audit penuh semua alat, state penyimpanan, endpoint, error/batas, i18n, a11y non-visual, serta protokol cek kedua belum selesai. P0 redaksi PDF dan P1 privasi/dependensi sudah diperbaiki. Sebagian P1 panduan/contoh sudah ditangani; lihat tabel `docs/AUDIT.md` untuk daftar terbuka dan `docs/VERIFICATION.md` untuk bukti smoke.

- Audio & Video: production smoke menemukan FFmpeg macet karena URL class worker mentah meminta `const.js`/`errors.js` yang tidak ikut dibundel. Pemuatan worker default Vite menyelesaikan masalah; ekspor MP3 dan potong MP4 kini lulus pada server production lokal dengan fixture sintetis. Regresi unit (20/20), route (48/48), API key sintetis/mock, dan kedua audit dependency (0 advisori) lulus ulang; gate Fase 2 tetap tertutup sampai semua temuan terbuka ditangani.

## Belum dikerjakan

- Fitur Gelombang 1 lainnya, Gelombang 2, dan Gelombang 3 dari spesifikasi belum diimplementasikan.
- Screenshot perubahan awal sejumlah alat PDF dan batch delapan panduan sudah dibandingkan; screenshot seluruh temuan yang tersisa belum selesai.
- Perbaikan temuan dan gerbang Fase 2.
- Gelombang 1, Gelombang 2, Gelombang 3.
- Verifikasi akhir dan push ke branch kerja.

## Langkah berikutnya

1. Tambahkan langkah dan contoh pada alat P1 yang masih tercatat di `docs/AUDIT.md`.
2. Lengkapi uji batas/error/cancel, bahasa, mobile, storage/restore, kamera/format khusus, job expiry, dan screenshot pascaperbaikan.
3. Lengkapi/perbaiki temuan P0/P1 satu per satu, jalankan semua tes ulang, lalu nilai gerbang Fase 2. Tidak ada fitur Gelombang dimulai sebelum gate.
- Terbilang dan Timestamp/UUID/Cron Gelombang 1: spesifikasi ditulis sebelum kode; unit 6/6, production smoke, dan build lulus. Menu ID/EN sudah tersedia. Cek kedua selesai dari `npm ci` bersih dan konteks browser baru; dashboard dibanding baseline, screenshot alat baru diinspeksi. Cron tetap tidak mendukung nama bulan/hari dan makro khusus.
- Jam Dunia & Zona Waktu Gelombang 1: spesifikasi sebelum kode, unit DST 3/3, build, dan production smoke lulus. Mendukung zona IANA tambahan dan memilih kemunculan awal pada waktu DST berulang; input waktu yang hilang karena DST ditolak. Cek kedua selesai dari `npm ci` bersih, build, unit 44/44, smoke browser baru, ID/EN, dan 360/1280 px. Dashboard dibanding baseline dan screenshot alat baru diinspeksi.
- To-do & Habit Tracker Gelombang 1: spec ditulis sebelum kode. Cek 1/2 selesai: `npm ci` bersih, build, 48/48 unit, persistence setelah reload, streak, ekspor JSON/CSV, validasi backup, ID/EN, 360/1280 px. Screenshot mobile alat baru diinspeksi.
- Catatan Cepat Gelombang 1: spec ditulis sebelum implementasi. Markdown aman, search/tag/pin, storage berversi, backup, dan ekspor MD/TXT diimplementasikan. Cek 1/2 selesai: `npm ci` bersih, build, unit 52/52, production smoke, ID/EN, 360/1280 px. Screenshot mobile diinspeksi.
- Timer & Stopwatch Gelombang 1: spec ditulis sebelum kode. Cek 1/2 selesai: install bersih, build, unit 55/55, browser baru, countdown/stopwatch, izin notifikasi setelah klik, ID/EN, 360/1280 px; dashboard dibanding baseline, layar baru diinspeksi. Audibilitas WebAudio perlu cek fisik.
- Kalkulator Tanggal & Hari Kerja Gelombang 1: cek 1/2 selesai; `npm ci` bersih, build, unit 58/58, browser baru, smoke ID/EN, 360/1280 px. Tidak memuat tanggal libur yang belum diverifikasi; peringatan dan input kustom aktif. Dashboard dibanding baseline, layar baru diinspeksi. Referensi ada di `docs/TODO-VERIFY.md`.
