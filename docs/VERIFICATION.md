# Catatan Verifikasi

Tanggal pembaruan: 2026-12-08 (Asia/Jakarta). Semua tes memakai fixture sintetis. Layanan eksternal hanya dites melalui mock lokal; tidak ada API key atau file pribadi sungguhan.

## Regresi lintas aplikasi

| Cek | Perintah/lingkungan | Hasil |
|---|---|---|
| Instalasi bersih | `npm ci` | ✅ 733 paket ditambahkan; 0 vulnerabilities |
| Build/typecheck produksi | `npm run build` | ✅ selesai dengan exit 0. Vite masih memberi warning beberapa chunk >500 kB (P2 performa). |
| Unit test | `node --test tests/*.test.mjs` | ✅ 20/20 |
| Audit paket | `npm audit`; `npm audit --omit=dev` | ✅ 0 vulnerabilities pada tree penuh dan produksi |
| Hasil PPTX sesudah override `image-size` | `node tests/pptxgen-smoke.mjs` | ✅ PPTX dibuka ulang dari ZIP; slide dan PNG tertanam ditemukan |
| Semua route katalog | `node tests/catalog-route-smoke.mjs` di `npm start` | ✅ 48/48 dibuka tanpa uncaught page error. Tiga 503 tanpa key sesuai kondisi yang diuji. Ini bukan tes fungsi tiap route. |
| Sweep rute build terbaru v1.0.23.0 | `SMOKE_URL=http://127.0.0.1:10000/ node tests/catalog-route-smoke.mjs` | ✅ 48 rute terbuka; 0 uncaught/page runtime error. Tiga console 503 dari layanan cloud/OCR tanpa key, sesuai setup keyless. |
| Sweep setelah perbaikan Media | `SMOKE_URL=http://127.0.0.1:10000/ node tests/catalog-route-smoke.mjs` pada production build terbaru | ✅ 48/48 dibuka tanpa uncaught page error; tiga console 503 layanan keyless sesuai kondisi yang diuji. |
| API AI, error dan job | `node tests/server-ai-smoke.mjs` | ✅ key kosong, invalid, kuota, fallback, poll job, redaksi key, dan theme admin mock |
| Infrastruktur Gemini bernama | `node tests/server-ai-smoke.mjs` | ✅ enam status lane di health; key invalid; key primary kosong; failover 503/429; cooldown primary/fallback; 429 + `retryAfter` bila keduanya habis; tidak ada panggilan Google nyata |
| API umum | Node fetch terhadap `npm start` | ✅ health, buat/ikuti short link, job tidak dikenal 404, iLogbook nonaktif memberi 503 |
| Pembuat Password | Cek 1: `node --test tests/password-generator.test.mjs`, `node tests/password-generator-smoke.mjs`, `npm run build`. Cek 2: `npm ci`, build ulang, unit test 32/32, smoke Playwright dengan profil browser baru. | ✅ Pembuatan dan pilihan karakter, hindari karakter serupa, clipboard + baca balik, isi unduhan `.txt`, reset, pencarian ID/EN, lebar 360 px dan 1280 px tanpa overflow, tanpa page error/request eksternal. Screenshot dashboard desktop/mobile cocok polanya dengan baseline; hitungan kategori Lainnya bertambah satu kartu seperti diharapkan. Layar alat baru tidak memiliki baseline lama; screenshot desktop/mobile diinspeksi dan disimpan lokal. File unduhan tidak dienkripsi dan diberi peringatan. |
| Kalkulator Usia | `node --test tests/age-calculator.test.mjs`; `node tests/age-calculator-smoke.mjs` pada production build | ✅ Install bersih, build, unit 3/3, dan production smoke: acuan tanggal tetap dan tepi bulan/kabisat, validasi masa depan, clipboard + baca balik, isi unduhan TXT, reset, pencarian ID/EN, lebar 360/1280 px, tanpa page error/request eksternal. Screenshot alat baru diinspeksi; tidak ada baseline lama. |

## Smoke alur inti pada build produksi

Semua skrip berikut berhasil pada 2026-12-06 setelah `npm ci` dan `npm run build`. Skrip memakai dua run atau lebih dan membuka ulang hasil PDF/XLSX/DOCX/ZIP bila tersedia.

| Alat | Skrip | Hasil cek produksi |
|---|---|---|
| Super Merge PDF | `tests/merge-smoke.mjs` | ✅ Contoh dua PDF dibuka ulang (2 halaman); fixture normal diuji dua kali (26 halaman); langkah/copy ID dan EN diperiksa |
| Kalkulator Ilmiah | `tests/calculator-smoke.mjs` | ✅ contoh `sin(30) + 2^3` = 8.5, input invalid, reset; dua run desktop/mobile |
| Excel & CSV Merger | `tests/spreadsheet-smoke.mjs` | ✅ contoh 2 CSV dideduplikasi ke 3 nama yang diharapkan; fixture XLSX dibuka ulang dan diuji dua kali |
| Bulk Image Optimizer | `tests/image-optimizer-smoke.mjs` | ✅ contoh PNG lokal + PNG/JPG/WebP fixture diuji; signature keluaran valid, fixture diulang dua kali |
| QR & Barcode Generator | `tests/code-generator-smoke.mjs` | ✅ contoh QR dan fixture QR/Code 128; PDF keluaran dibuka ulang. Pemindaian fisik belum diuji. |
| DOCX Mail Merge | `tests/mail-merge-smoke.mjs` | ✅ contoh DOCX+CSV dan fixture diperiksa; ZIP dibuka ulang, field cocok dengan data sintetis |
| Batch Split PDF | `tests/split-pdf-smoke.mjs` | ✅ Contoh rentang 2–4 menghasilkan PDF 3 halaman dalam ZIP; fixture normal diuji dua kali dan jumlah halaman diperiksa; label ID/EN diperiksa |
| Atur & Gabungkan Halaman PDF | `tests/organize-pdf-smoke.mjs` | ✅ Contoh 4 halaman diubah menjadi 3; fixture normal diuji dua kali (24 halaman dan rotasi diperiksa); copy ID/EN diperiksa |
| Crop PDF | `tests/crop-pdf-smoke.mjs` | ✅ Contoh satu halaman dengan CropBox mengecil; fixture 25 halaman diuji dua kali; copy ID/EN diperiksa |
| Sign & Stamp PDF | `tests/sign-stamp-smoke.mjs` | ✅ PDF contoh dan fixture 25 halaman dibuka ulang; fixture diuji dua kali; copy ID/EN diperiksa. Mode gambar/manual belum diuji. |
| Batch Compress PDF | `tests/compress-pdf-smoke.mjs` | ✅ Contoh dan fixture diuji, hasil PDF dibuka ulang dan ukuran halaman diperiksa; klaim ukuran/mutu visual belum dinilai; copy ID/EN diperiksa |
| Gambar ↔ PDF | `tests/image-pdf-smoke.mjs` | ✅ Contoh gambar menghasilkan PDF 1 halaman, contoh PDF menghasilkan 2 gambar dalam ZIP; fixture dua arah diuji dua kali dan dibuka ulang; copy ID/EN diperiksa |
| Watermark & Nomor Halaman | `tests/watermark-pdf-smoke.mjs` | ✅ Contoh 2 halaman dan fixture 25 halaman diuji; fixture dua kali dan PDF dibuka ulang; copy ID/EN diperiksa |
| Protect & Redact PDF | `tests/pdf-redaction-security-smoke.mjs` | ✅ teks rahasia sintetis tidak dapat diekstrak dari PDF hasil yang dibuka ulang; copy ID/EN menyatakan halaman pertama saja yang disensor. Batas halaman dan posisi visual kotak belum dites otomatis. |
| Audio & Video Tools | `tests/media-tool-smoke.mjs` | ✅ Production build lokal: WebM audio sintetis diekspor ke MP3 dan WebM video dipotong ke MP4; signature MP3 dan kontainer MP4 diperiksa, tanpa page error. Tes pertama menemukan worker FFmpeg mentah gagal memuat modul relatif pada build; pemuatan diperbaiki memakai worker default yang dibundel Vite lalu kedua alur lulus. Kompresi, format lain, batas/error/cancel, kualitas visual, dan cek kedua belum diuji. |
| Impor CSV Keuangan | `tests/finance-csv.test.mjs`, `tests/finance-csv-import-smoke.mjs` | ✅ Unit parser: header ID/EN, tanggal dan nominal Indonesia, baris invalid, batas 500, dan kunci duplikat. Production UI smoke: unduh template; preview dan impor data valid sambil melewati baris invalid; duplikat dilewati; data tetap ada setelah reload IndexedDB; buku personal/perusahaan terpisah; tanpa page error atau request eksternal. |

Status `✅` pada daftar ini hanya berarti alur inti skrip tersebut lulus. Belum satu pun alat dianggap lulus protokol cek 1+2 penuh: fixture independen kedua, input kosong/salah/batas, cancel, bahasa ID/EN, penyimpanan/restore, screenshot pascaperbaikan, dan seluruh console belum diperiksa di setiap alat. Detail sisa skenario ada pada tabel `docs/AUDIT.md`.

## API key sintetis pada build produksi

| Alur | Skrip | Hasil |
|---|---|---|
| OCR PDF/gambar UI | `tests/ocr-ui-smoke.mjs` | ✅ Contoh PNG lokal + fixture PDF; consent wajib, key server sintetis/mock menghasilkan teks pada dua run, tanpa page error |
| Bulk OCR, withoutBG, CloudConvert, OCR converter | `tests/bulk-ocr-consent-smoke.mjs`, `tests/third-party-upload-consent-smoke.mjs` | ✅ Tidak ada request upload sebelum checkbox consent; OCR batch, penghapus latar cloud, CloudConvert, dan OCR dari PDF scan berhasil setelah persetujuan dengan key dan upstream mock produksi |
| OCR.space, withoutBG, CloudConvert, Split Bill, relationship, finance, similarity | `tests/keyed-services-production-smoke.mjs` | ✅ Respons berhasil dan format output diperiksa; mock menolak host lain |
| AI Research tanpa key | `tests/research-studio-consent-smoke.mjs` | ✅ Sumber tetap lokal, consent diperlukan, error setup terlihat |
| AI Research dengan key sintetis | `tests/research-studio-production-mock.mjs` | ✅ Contoh lokal tanpa request; consent, job asynchronous, polling, dan ringkasan tampil; Gemini dimock dan host eksternal tak terkait ditolak. Lima mode lain belum diuji. |

Mock tidak menggantikan uji provider sungguhan. Tanpa key aktif provider, kode akun, biaya, kuota, serta perubahan upstream bertanda ⚠️ dan harus diuji manual sebelum diandalkan untuk pengguna.

## Masih ⚠️ — perlu cek manual atau smoke tambahan

- Semua alat lainnya dalam `docs/INVENTORY.md`, termasuk Office Suite, 13 submenu Engineering, 6 kategori klinis, Photobox/kamera, media, scanner, penyimpanan keuangan/siklus/friendship, backup/restore, iLogbook dan alat bantu lain: belum diuji end-to-end secara menyeluruh. Buka tiap alat pada build produksi dan ikuti alur/input salah/cancel dalam `docs/AUDIT.md`; pakai profil browser sintetis baru. Kamera harus diuji dengan izin kamera nyata.
- Tanpa key layanan nyata, uji manual dengan key yang memang berizin untuk memastikan kuota/provider; jangan gunakan data sensitif. Layanan yang harus dipastikan pada deployment: OCR.space, withoutBG, CloudConvert, Gemini dan sumber harga/kurs XAUS/Yahoo.
- Job expiry 10 menit, pembatalan saat upstream berjalan, batas payload maksimum setiap tool, file terenkripsi/HEIC, pembaca layar/keyboard penuh, kamera dua perangkat WebRTC, dan PWA offline/update belum lolos protokol.
- Consent UI AI keuangan (assistant + forecast) dan pemeriksa kemiripan (termasuk mode otomatis/parafrase) baru diverifikasi lewat build/typecheck; request-spy produksi sebelum/sesudah consent masih perlu dijalankan.
- Screenshot Research Studio setelah consent dibandingkan pada empat variasi ukuran/tema. Tinggi berubah akibat teks peringatan dan checkbox yang memang ditambahkan. Tidak ada file stylesheet, design token, atau gaya bersama diubah. Perubahan alur dicatat di `docs/UI-CHANGELOG.md`.

Gate Fase 2: **belum lulus**. Sisa daftar di atas dan P1 pada `docs/AUDIT.md` harus ditutup atau memiliki alasan teknis tertulis sebelum masuk Fase 2.
| Terbilang + Timestamp/UUID/Cron | `node --test tests/terbilang.test.mjs tests/dev-utilities.test.mjs`; `tests/new-wave1-tools-smoke.mjs` | ✅ Cek 1/2: `npm ci` bersih, build, unit 48/48 untuk seluruh suite, browser baru, ID/EN, contoh, clipboard, epoch, UUID, cron, 360/1280 px, tanpa error/request eksternal. Dashboard dibanding baseline; layar baru diinspeksi. |
| Jam Dunia & Zona Waktu | `node --test tests/world-clock.test.mjs`; `SMOKE_URL=http://127.0.0.1:10000/ node tests/new-wave1-tools-smoke.mjs`; `npm run build` | ✅ Cek 1 dan 2: `npm ci` bersih (733 paket, 0 kerentanan), build, unit 44/44, smoke production dari konteks browser baru. Menguji konversi DST, waktu hilang/berulang, validasi tanggal/zona, rapat London→Jakarta, salin, ID/EN, 360/1280 px, tanpa request eksternal. Dashboard dibanding baseline; screenshot UI baru diinspeksi dan disimpan lokal. |
| To-do & Habit Tracker | `node --test tests/todo-habits.test.mjs`; `node --experimental-strip-types --test tests/site-data-backup.test.mjs`; `tests/new-wave1-tools-smoke.mjs` | ✅ Cek 1/2: install bersih, build, unit 48/48, simpan/muat setelah reload, streak harian, ekspor JSON/CSV dibuka ulang, kunci masuk backup dan validasi skema, ID/EN, mobile/desktop, tanpa page error/request eksternal. Screenshot mobile alat baru diinspeksi. |
| Catatan Cepat | `node --test tests/quick-notes.test.mjs`; `node --experimental-strip-types --test tests/site-data-backup.test.mjs`; `npm ci`; `npm run build`; production smoke | ✅ Cek 1/2: install bersih, build, 52/52 unit seluruh suite, browser baru, create/search/tag/pin/reload, ekspor MD, HTML mentah/link JavaScript tidak dieksekusi, backup tervalidasi, ID/EN, 360/1280 px, tanpa page error/request eksternal. Screenshot mobile diinspeksi.
| Timer & Stopwatch | `node --test tests/timer-stopwatch.test.mjs`; `npm ci`; `npm run build`; production smoke | ✅ Cek 1/2: install bersih, build, unit 58/58, browser baru, countdown/pause/resume, stopwatch pause/resume/reset, izin notifikasi hanya setelah klik, ID/EN, 360/1280 px, tanpa page error/request eksternal. Dashboard dibanding baseline; layar baru diinspeksi. Bunyi WebAudio dibuat lokal, tetapi audibilitas perangkat fisik masih perlu dicek. |
| Kalkulator Tanggal & Hari Kerja | `node --test tests/date-workday.test.mjs`; `npm ci`; `npm run build`; production smoke | ✅ Cek 1/2: clean install, build, 58/58 unit, browser baru, selisih tanggal, hari kerja maju/mundur, weekend/libur custom, warning untuk tahun tanpa dataset resmi, ID/EN, 360/1280 px, tanpa request eksternal. Screenshot UI baru diinspeksi; angka libur resmi tidak dimuat sebelum verifikasi. |
| Konversi Satuan Laboratorium | `node --test tests/lab-units.test.mjs`; `npm run build`; production browser smoke | ⚠️ Unit 2/2 dan build lulus; smoke awal buka alat dari Kesehatan → Fungsi Organ & Lab, glukosa dan HbA1c contoh diuji. Belum diselesaikan cek 2: instalasi bersih, fixture kedua, ID/EN, full console/request audit, dan pembandingan screenshot baseline. |
| Dashboard discovery | `npm ci`; `npm run build`; `node --test tests/*.test.mjs`; `tests/new-wave1-tools-smoke.mjs`; production Playwright | ✅ Cek 2: clean install 733 paket/0 advisori, build, 64/64 unit, smoke semua fitur Wave 1, Ctrl+K/fuzzy/arrow/Enter, simulasi iPhone search palette, favorit/recent/profesi, backup validation, ID/EN, 360/1280 px, tanpa page error/request eksternal. Screenshot dashboard bersih dibanding baseline: hanya baris akses Mode Profesi/petunjuk palette yang ditambahkan; screenshot skenario tersimpan di `test-artifacts/dashboard-discovery-*.png`. Perangkat fisik tidak dites. |
| Pustaka Template Dokumen | `npm ci`; `npm run build`; `node --test tests/*.test.mjs`; production Playwright | ⚠️ Clean install 733 paket/0 advisori, build, 67/67 unit, template generate/sanitasi, DOCX+Markdown download dan DOCX dibuka ulang, template khusus tetap ada setelah reload, ID/EN, panel template muat pada 360/1280 px, no page errors/external requests. Print preview A4 terbentuk; penyimpanan fisik sebagai PDF masih perlu uji manual karena dialog browser. Pada lebar 360 px navbar Office Suite yang sudah ada dapat melebar hingga 409 px (lihat `docs/TODO-VERIFY.md`).
| Pengacak Kelompok & Undian | `npm ci`; `npm run build`; `node --test tests/*.test.mjs`; `tests/new-wave1-tools-smoke.mjs`; production Playwright | ✅ Clean install 733 paket/0 advisori, build, 71/71 unit, smoke Wave 1, browser ID/EN menguji seed berulang, pembagian berdasar jumlah/ukuran, unduhan CSV, impor CSV dan XLSX, 360/1280 px, tanpa page errors/request eksternal. Dashboard 360 px bersih dibanding baseline; penambahan kategori Pendidikan sesuai permintaan, semua gaya kartu lain sama.
| Invoice & Kwitansi | `node --test tests/invoice.test.mjs`; `node --test tests/site-data-backup.test.mjs`; `node --test tests/*.test.mjs`; `npm run build`; production Playwright | ✅ Invoice 4/4 (termasuk PDF multi-halaman dengan logo/TTD PNG), backup 8/8, seluruh suite 76/76, build, dan smoke ID/EN lulus. Browser menguji total, PDF invoice/kwitansi dapat dibuka, restore draf, 360/1280 px, tanpa page error/request eksternal. Printer fisik dan pembaca layar belum diuji.
| Metadata PDF | `node --test tests/pdf-metadata.test.mjs`; `node --test tests/*.test.mjs`; `npm ci`; `npm run build`; production Playwright | ✅ Install bersih 733 paket/0 advisori; full suite 77/77; unit memastikan Info/XMP umum hilang dan halaman tetap utuh; browser ID/EN 360/1280 px, contoh → sanitasi → hasil, tanpa page/console error atau external request. Metadata pada lampiran tertanam/nonstandar tidak dijamin terhapus; penyimpanan ulang dapat membatalkan tanda tangan digital.

| Menu dashboard Inggris | Build + Playwright dengan bahasa EN | ✅ Seluruh 10 kategori dan daftar kartu alat tampil dalam bahasa Inggris; navigasi alat menampilkan `← Menu`, nama aksesibilitas logo, dan sumber kutipan beranda sudah dilokalkan. Kartu Finance/Engineering/Health/Education/PDF diperiksa di browser.
| Menu Favorit & kartu subkategori | Build + Playwright ID/EN, desktop/mobile | ✅ Favorit dapat dibuka sebagai menu tersendiri; tambah/hapus melalui bintang, daftar kosong memberi petunjuk. Lebar kartu sama pada 360 dan 1440 px; tinggi setiap baris 150 px, posisi bintang mengikuti kartu. Panel Favorit/Terakhir dipakai diuji berdampingan pada tema Natal di desktop dan bertumpuk di mobile; build lulus.
