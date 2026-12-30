# Inventaris Aplikasi

Lihat [flowchart dan alur fitur](FEATURE-FLOWS.md) untuk rute yang tersedia saat ini.

Inventaris ini diambil dari README, `src/types/index.ts`, `src/components/tools/ToolDashboard.tsx`, `src/App.tsx`, server, dan workers pada baseline `2776897f13fc181a0c3bf7830bd4ed126eed163f`.

## Alat dan komponen

| Alat / modul | Komponen atau implementasi utama | Cakupan yang tercatat |
|---|---|---|
| Super Merge PDF | `src/components/tools/MergeTool.tsx`, `src/workers/merge.worker.ts` | Gabung PDF dan urut file |
| Batch Split PDF | `SplitTool.tsx`, `src/workers/split.worker.ts` | Pisah halaman dan ZIP |
| Atur & Gabungkan Halaman PDF | `OrganizeTool.tsx` | Urut, putar, hapus halaman |
| Crop PDF | `CropTool.tsx`, `src/workers/crop.worker.ts` | Crop halaman PDF |
| Sign & Stamp PDF | `SignStampTool.tsx`, `src/workers/watermark.worker.ts` | Tanda tangan dan stempel |
| Batch Compress PDF | `CompressTool.tsx` | Kompres PDF hasil scan |
| Images ke PDF / PDF ke Images | `ImagePdfTool.tsx`, `src/workers/image-converter.worker.ts` | Konversi gambar/PDF dan ZIP |
| Watermark & Nomor Halaman | `WatermarkTool.tsx`, `src/workers/watermark.worker.ts` | Watermark dan nomor halaman |
| Protect & Redact PDF | `ProtectTool.tsx` | Sensor dan buka proteksi |
| OCR PDF / gambar | `OcrTool.tsx`, endpoint `/api/ocr` | OCR.space melalui server |
| Excel & CSV Merger | `office/SpreadsheetTool.tsx`, `src/workers/table-merge.worker.ts` | Gabung, normalisasi, deduplikasi |
| Bulk Image Optimizer | `office/ImageOptimizerTool.tsx`, `src/workers/image-optimizer.worker.ts` | Kompres, resize, watermark, ZIP |
| QR & Barcode Generator | `office/CodeGeneratorTool.tsx`, `src/workers/code-pdf.worker.ts` | QR/barcode dari teks/tabel |
| DOCX Mail Merge | `office/MailMergeTool.tsx`, `src/workers/mail-merge.worker.ts` | Dokumen massal dari data tabel |
| Audio & Video Tools | `office/MediaTool.tsx`, `src/workers/media.worker.ts` | Kompres, trim, ekstrak audio |
| Hapus latar foto | `office/AIStudioTool.tsx`, `src/workers/background-removal.worker.ts`, `background-removal-cloud.worker.ts` | Mode lokal dan withoutBG |
| OCR gambar massal | `OcrTool.tsx` | OCR.space |
| Kalkulator ilmiah | `ScientificCalculatorTool.tsx` | Kalkulasi lokal |
| Mini Games | `PlayGamesTool.tsx`, `src/utils/mini-games.ts` | Sudoku, 2048, Zip, Patches, Queens |
| Photobox | `PhotoboxTool.tsx`, `src/workers/photobox-video.worker.ts` | Foto, kolase, video |
| Pemendek Link | `LinkShortenerTool.tsx`, `server/short-links.mjs`, `/api/short-links` | Link sementara di memori server |
| Pembuat Password | `PasswordGeneratorTool.tsx`, `src/utils/password-generator.mjs` | Password acak lokal memakai Web Crypto; output sementara tidak disimpan |
| Kalkulator Usia | `AgeCalculatorTool.tsx`, `src/utils/age-calculator.mjs` | Hitung umur kalender dan ulang tahun; seluruh data hanya di memori browser |
| Konversi Dokumen | `DocumentConverterTool.tsx`, `/api/convert-cloud` | PDF/Word/Excel/PowerPoint/gambar; lokal atau CloudConvert |
| Office Suite | `OfficeSuiteTool.tsx` | Editor dokumen, spreadsheet, presentasi |
| AI Research Studio | `office/ResearchStudioTool.tsx`, `/api/ai/research`, `/api/ai/jobs/:id` | Analisis dokumen dengan persetujuan |
| Engineering Suite (13 submenu) | `engineering/EngineeringSuiteTool.tsx` | Grafik Data; Grafik & Rumus; Konversi Satuan; Kode & Data; Diagram; Model 3D/CAD; Oli & Pelumas; Aliran & Hidrolik; Panas & Pendingin; Balok & Roda Gigi; Motor & Listrik; Sensor & Elektronika; Beton & Besi |
| Kalkulator Hidrolik | `engineering/HydraulicCalculatorTool.tsx` | Silinder, pipa, akumulator, press |
| Buka Excel & Grafik | `engineering/EngineeringWorkbookTool.tsx` | Workbook multi-sheet dan grafik |
| Alat Bantu Klinis (6 kategori) | `ClinicalCalculatorTool.tsx`, `ClinicalCalculatorSuite.tsx` | Cairan & Diare; Obstetri; Emergency; Status Gizi; Dosis & Farmakologi; Fungsi Organ & Lab |
| Draft Logbook iLogbook | `IlogbookHealthTool.tsx`, `src/workers/ilogbook.worker.ts`, `/api/ilogbook/*` | Draft AI dan otomasi opsional |
| Document Scanner | `DocumentScannerTool.tsx`, `src/workers/document-scanner.worker.ts` | Kamera/foto, koreksi perspektif, PDF/ZIP |
| Pelacak Siklus | `MenstrualTrackerTool.tsx` | Kalender lokal dan ekspor ICS |
| Keuangan Pribadi & Perusahaan | `FinanceTool.tsx`, `src/utils/finance-csv.mjs`, `src/workers/finance-report.worker.ts` | Buku lokal, impor CSV dengan pratinjau, transaksi, aset, laporan |
| Bagi Tagihan | `SplitBillTool.tsx`, `server/gemini-receipt.mjs`, `/api/split-bill/parse` | OCR dan parsing AI opsional |
| AI Keuangan | `FinancialAssistant.tsx`, `/api/ai/finance`, `/api/ai/jobs/:id` | Analisis agregat dengan persetujuan |
| Friendship Tracker | `FriendshipTrackerTool.tsx`, `/api/ai/relationship` | Catatan lokal dan AI opsional |
| Backup lokal | `SiteDataBackupTool.tsx`, `src/utils/site-data-backup.ts` | Backup/restore data situs |
| Tema musiman | `src/App.tsx`, `src/utils/seasonal-schedule.mjs`, `/api/theme` | Tema terjadwal dan sinkronisasi server |
| i18n | `src/i18n/LanguageContext.tsx`, `id.ts`, `en.ts`, `catalog.en.ts`, `messages.ts` | Bahasa Indonesia/Inggris |
| PWA | `vite.config.ts`, `public/` | Service worker, manifest, cache aset |

Catatan: Tool menu mencantumkan 25 alat inti sesuai README. `ToolId` tambahan (`finance`) adalah rute/menu keuangan payung. Friendship Tracker merupakan akses tersembunyi lewat tahun footer.

## Dependensi utama

- UI/build: React 19, TypeScript 7, Vite 8, Tailwind CSS 4, `vite-plugin-pwa`.
- PDF/dokumen: `pdf-lib`, `pdfjs-dist`, `docx`, `docxtemplater`, `docx-preview`, `mammoth`, `pptxgenjs`, `pptx-browser`.
- Tabel/data: `@e965/xlsx`, `papaparse`, `js-yaml`, `jszip`.
- Media/visualisasi: `@ffmpeg/ffmpeg`, `@ffmpeg/core`, `browser-image-compression`, `@huggingface/transformers`, `three`, `echarts`, `mermaid`, `html2canvas`.
- Lainnya: `mathjs`, `qrcode`, `jsbarcode`, `react-markdown`, `remark-gfm`, `diff`, `dxf-parser`, `ws`, `cloudconvert`.

## API server

- `GET /api/health`, `GET|POST /api/theme`
- `POST /api/short-links`, redirect slug pendek
- `/api/ilogbook/*` (proxy otomasi bila diaktifkan)
- `POST /api/remove-background-cloud`, `GET /api/withoutbg/credits`
- `POST /api/ocr`, `POST /api/split-bill/parse`
- `POST /api/ai/research`, `/api/ai/finance`, `/api/ai/relationship`, `/api/ai/similarity`
- `GET|POST /api/ai/jobs/:id` (poll/cancel sesuai implementasi)
- `POST /api/convert-cloud`, `GET /api/cloudconvert/quota`

## Environment variable yang dibaca server

`PORT`, `ILOGBOOK_PORT`, `THEME_ADMIN_KEY`, `WITHOUTBG_API_KEY`, `OCR_SPACE_API_KEY`, `GEMINI_API_KEY`, `GEMINI_RESEARCH_API_KEY`, `GEMINI_SIMILARITY_API_KEY`, `GEMINI_TOOLS_API_KEY`, `GEMINI_MEDIA_API_KEY`, `GEMINI_FALLBACK_API_KEY`, `GEMINI_MODEL`, `GEMINI_MODEL_<LANE>`, `CLOUDCONVERT_API_KEY`, `RENDER_GIT_COMMIT`, `ENABLE_ILOGBOOK_AUTOMATION`. Server child process juga meneruskan URL lokal `AI_FINANCE_URL` dan variabel koneksi otomasi sesuai konfigurasi di `server/index.mjs`.
| Terbilang | `TerbilangTool.tsx`, `src/utils/terbilang.mjs` | Mengubah angka ke kata Bahasa Indonesia, lokal tanpa penyimpanan |
| Utilitas Timestamp/UUID/Cron | `DevUtilitiesTool.tsx`, `src/utils/dev-utilities.mjs` | Konversi waktu, UUID v4, dan jadwal cron lima kolom, lokal |
| Jam Dunia & Zona Waktu | `WorldClockTool.tsx`, `src/utils/world-clock.mjs` | Membandingkan jam beberapa zona IANA dan mengonversi waktu rapat lokal dengan aturan DST |
| To-do & Habit Tracker | `TodoHabitsTool.tsx`, `src/utils/todo-habits.mjs` | Penyimpanan lokal berversi untuk tugas/kebiasaan, ikut backup, ekspor JSON/CSV |
| Catatan Cepat | `QuickNotesTool.tsx`, `src/utils/quick-notes.mjs` | Catatan Markdown lokal dengan pencarian, tag, sematan, ekspor MD/TXT, ikut backup |
| Timer & Stopwatch | `TimerStopwatchTool.tsx`, `src/utils/timer-stopwatch.mjs` | Countdown berbasis deadline, stopwatch akumulatif, bunyi WebAudio, notifikasi setelah klik izin |
| Kalkulator Tanggal & Hari Kerja | `DateWorkdayTool.tsx`, `src/utils/date-workday.mjs` | Selisih tanggal, hari kerja, akhir pekan/hari libur yang dapat diatur; dataset resmi masih kosong menunggu verifikasi |
| Referensi hari libur Indonesia | `src/data/holidays-id.json` | Sumber resmi dicatat, dataset tahun kosong sampai tanggal ditranskripsi dan diverifikasi |
