# Alur fitur Myworkingtools

Panduan ini mengikuti rute yang terdaftar di [ToolId](../src/types/index.ts), [katalog alat](../src/components/tools/ToolDashboard.tsx), dan [routing aplikasi](../src/App.tsx). Nama di dalam kode adalah ID rute. Diagram menunjukkan titik masuk, keputusan, hasil, dan jalan kembali. Tabel merinci tindakan untuk setiap alat, termasuk submenu yang punya ID sendiri.

- [Navigasi dan proses berbasis file](#navigasi-dan-proses-berbasis-file)
- [PDF, scanner dan OCR](#pdf-scanner-dan-ocr)
- [Office, konversi dan riset](#office-konversi-dan-riset)
- [Keuangan dan tagihan](#keuangan-dan-tagihan)
- [Kesehatan dan iLogbook](#kesehatan-dan-ilogbook)
- [Engineering](#engineering)
- [Media, foto dan rapat](#media-foto-dan-rapat)
- [Game, belajar dan Clipboard](#game-belajar-dan-clipboard)
- [Utilitas dan data situs](#utilitas-dan-data-situs)

## Navigasi dan proses berbasis file

```mermaid
flowchart TD
    A["Beranda"] --> B{"Cara membuka alat"}
    B --> C["Pilih kategori atau cari tindakan"]
    B --> D["Buka tautan alat atau undangan yang didukung"]
    C --> E["Buka alat atau submenu tujuan"]
    D --> E
    E --> F{"Alat menerima file?"}
    F -->|Ya| G["Pilih, drop, atau terima hasil dari alat lain"]
    F -->|Tidak| H["Isi input, buka ruang, atau pilih aktivitas"]
    G --> I{"File sesuai tipe dan batas alat?"}
    I -->|Tidak| G
    I -->|Ya| J["Atur opsi dan jalankan"]
    H --> J
    J --> K{"Mode yang dipilih mengirim data?"}
    K -->|Layanan pemrosesan cloud| L["Tinjau sumber dan beri persetujuan"]
    K -->|Lokal atau layanan ruang| M["Jalankan alur alat"]
    L -->|Ya| M
    L -->|Batal| E
    M --> N{"Berhasil?"}
    N -->|Tidak| J
    N -->|Ya| O["Unduh, simpan, salin, atau teruskan jika didukung"]
    O --> E
    E -->|Kembali| C
```

Pemrosesan file lokal menggunakan worker sesuai alat. Menolak persetujuan menghentikan pengiriman cloud yang memerlukannya. Ruang video, game online, Clipboard Langsung, dan pemendek tautan memakai layanan jaringan melalui tindakan pengguna masing-masing. Rincian penyimpanan, batas layanan, dan API ada di [arsitektur](ARCHITECTURE.md) dan [panduan deployment](DEPLOYMENT.md).

## PDF, scanner dan OCR

```mermaid
flowchart LR
    A["Pindai dokumen"] --> B["Koreksi dan susun halaman"]
    B --> C["Ekspor PDF atau gambar"]
    B -->|Halaman aktif JPEG| D["OCR"]
    C -->|PDF lengkap| E["Redact"]
    F["Alat PDF"] --> G{"ResultCard menawarkan file yang kompatibel?"}
    G -->|Ya| H["Compress, Sign atau Protect"]
    G -->|Tidak| I["Unduh hasil"]
    D --> J["Tinjau teks"]
    J -->|TXT yang memenuhi batas| K["Sumber lokal di Notebook Riset"]
```

Handoff mempertahankan file di memori tab, memeriksa tipe dan ukuran, dan dikonsumsi sekali oleh alat tujuan. PDF parsial, ZIP, dan file di luar batas tidak ditawarkan sebagai handoff PDF. Membuka OCR atau Notebook Riset lewat handoff tidak langsung mengirim data.

| Alat | Alur |
|---|---|
| `merge` | Pilih minimal dua PDF → urutkan file → gabungkan → unduh atau teruskan hasil kompatibel. |
| `split` | Masukkan PDF → tentukan halaman atau rentang → pisahkan → unduh hasil PDF atau ZIP sesuai mode. |
| `organize` | Buka PDF → urutkan, putar, atau buang halaman → simpan susunan baru. |
| `crop` | Buka PDF → pilih area crop dan halaman sasaran → proses → unduh. |
| `sign` | Buka PDF → siapkan tanda tangan atau stempel → atur posisi → unduh salinan. |
| `compress` | Masukkan PDF → pilih kualitas → jalankan kompresi → bandingkan ukuran dan unduh. |
| `img2pdf` | Tambah gambar → atur urutan dan halaman → buat PDF. |
| `pdf2img` | Buka dari mode PDF ke gambar → pilih file dan pengaturan gambar → unduh hasil. |
| `watermark` | Masukkan PDF → atur watermark atau nomor halaman → proses → unduh. |
| `protect` | Pilih sensor, buka dengan kata sandi yang diketahui, atau bersihkan metadata → atur opsi sesuai mode → ekspor salinan. |
| `document-scanner` | Ambil foto atau impor gambar → koreksi perspektif → susun halaman → ekspor atau teruskan ke OCR/sensor. |
| `ocr` | Pilih file atau kamera → pilih mode lokal atau OCR.space → setujui jika memakai cloud → periksa teks dan unduh atau kirim ke Notebook Riset. |
| `bulk-ocr` | Tambah beberapa gambar → pilih mode → setujui jika memakai cloud → tinjau hasil per file dan ekspor. |

## Office, konversi dan riset

```mermaid
flowchart TD
    A["Office dan riset"] --> B["Docs, Sheets atau Slides"]
    B --> C["Buka atau buat berkas, edit, ekspor"]
    A --> D["Konversi dokumen"]
    D --> E{"Jalur yang dipilih memerlukan cloud?"}
    E -->|Ya| F["Tinjau persetujuan dan konversi"]
    E -->|Tidak| G["Konversi lokal"]
    F --> H["Unduh hasil"]
    G --> H
    A --> I["Notebook Riset"]
    I --> J["Impor sumber dan ekstrak isi"]
    J --> K["Pilih sumber untuk tugas"]
    K --> L["Setujui pengiriman untuk analisis AI"]
    L --> M["Chat atau buat keluaran Studio"]
    M -->|Sumber berubah| K
```

| Alat | Alur |
|---|---|
| `office-suite` | Docs untuk menulis dari dokumen atau template, Sheets untuk mengolah tabel, Slides untuk menyusun presentasi → pratinjau dan ekspor dari tab aktif. |
| `convert-documents` | Pilih sumber dan format tujuan → pilih mode yang tersedia → tinjau persetujuan pada jalur eksternal → konversi dan unduh. |
| `spreadsheet` | Masukkan Excel/CSV → atur penggabungan, normalisasi atau deduplikasi → ekspor tabel. |
| `code-generator` | Isi teks atau impor tabel → pilih QR/barcode → atur tampilan → unduh keluaran. |
| `mail-merge` | Masukkan template DOCX dan tabel penerima → cocokkan kolom dengan placeholder → buat dokumen massal → unduh. |
| `smart-mailing` | Siapkan data dan template → atur pemetaan serta pratinjau → buat keluaran → unduh. [Panduan Smart Mailing](SMART-MAILING.md). |
| `ai-research-studio` | Impor sumber yang didukung, termasuk hasil OCR dari handoff → ekstrak → pilih sumber → beri persetujuan → gunakan chat atau Studio. Jika sumber berubah, tinjau kembali persetujuan. |

## Keuangan dan tagihan

```mermaid
flowchart TD
    A["Pilih buku pribadi atau perusahaan"] --> B{"Sumber data"}
    B --> C["Pilih akun dan catat transaksi"]
    B --> D["Impor CSV dan tinjau pratinjau"]
    D -->|Ada baris bermasalah| E["Perbaiki CSV dan pilih ulang"]
    E --> D
    D -->|Konfirmasi| F["Ringkasan dan analisis buku aktif"]
    C --> F
    F --> G["Filter dan ekspor laporan PDF"]
    F --> H["Tinjau data agregat dan setujui analisis AI"]
    I["Bagi Tagihan"] --> J{"Input manual atau struk"}
    J -->|Struk| K["Tinjau pengiriman foto atau teks dan setujui"]
    J -->|Manual| L["Periksa item dan peserta"]
    K --> L
    L --> M["Atur alokasi dan bagikan hasil"]
```

| Alat | Alur |
|---|---|
| `finance` | Rute keuangan umum membuka buku pribadi. Pencarian aksi dapat membuka bagian transaksi, impor atau laporan. |
| `finance-personal` | Pilih buku pribadi → kelola akun, transaksi, portofolio, utang atau perencanaan → lihat ringkasan/analisis → ekspor laporan atau buka AI Keuangan setelah persetujuan. |
| `finance-business` | Pilih buku perusahaan → kelola akun dan transaksi perusahaan atau impor CSV → tinjau analisis → pilih periode, akun atau kategori laporan → ekspor PDF. |
| `split-bill` | Masukkan item manual atau pilih struk maksimal 4 MB → tinjau persetujuan OCR.space dan Gemini sebelum membaca struk → perbaiki jumlah, harga dan biaya tambahan → tetapkan peserta → bagikan hasil atau ekspor. |
| `invoice-receipt` | Pilih jenis dokumen → isi identitas, item dan total → periksa pratinjau → ekspor hasil. |

## Kesehatan dan iLogbook

```mermaid
flowchart TD
    A["Pilih jenis logbook dan workbook"] --> B{"Sumber isi"}
    B --> C["Isi atau petakan data lokal"]
    B --> D["Tinjau catatan dan setujui Gemini"]
    C --> E["Validasi dan tinjau draf"]
    D --> E
    E --> F{"Cara melanjutkan"}
    F --> G["Unduh workbook"]
    F --> H["Simpan draf lewat koneksi browser atau otomasi"]
    H --> I["Login ke layanan sesuai jalur dan isi CAPTCHA manual bila diminta"]
    I --> J{"Mode otomasi yang mendukung pilihan"}
    J -->|Default| K["Simpan sebagai draf"]
    J -->|Final| L["Konfirmasi terpisah lalu kirim"]
    K --> M["Cek status dan hasil sebelum mengulang"]
    L --> M
```

| Alat | Alur |
|---|---|
| `clinical-calculator` | Pilih Cairan & Diare, Obstetri, Emergency, Status Gizi, Dosis & Farmakologi, atau Fungsi Organ & Lab → isi nilai dan satuan → periksa hasil beserta batas alat. |
| `ilogbook-health` | Catat isian lokal atau siapkan workbook → pilih sheet dan tinjau draf → unduh atau lanjut ke jalur otomasi yang dipilih. Progres laptop/Render dapat dibaca kembali selama sesi dan versi workbook masih cocok. Jika versi berubah, unggah ulang dan tinjau sebelum menjalankan. |
| `menstrual-tracker` | Catat siklus → lihat kalender lokal dan perkiraan → ekspor kalender bila diperlukan. |

## Engineering

```mermaid
flowchart LR
    A["Engineering"] --> B["Cari modul atau pilih submenu"]
    B --> C{"Masukan"}
    C --> D["Tabel atau workbook"]
    C --> E["Rumus, satuan atau parameter"]
    C --> F["Kode, diagram atau model"]
    D --> G["Pilih data dan kolom"]
    E --> H["Validasi nilai dan satuan"]
    F --> I["Tinjau sumber dan pratinjau"]
    G --> J["Lihat hasil dan ekspor bila tersedia"]
    H --> J
    I --> J
```

| Alat | Alur |
|---|---|
| `engineering-suite` | Buka indeks modul → cari berdasarkan nama atau kategori → buka modul, lalu kembali ke indeks untuk berpindah. |
| `engineering-data` | Masukkan tabel → pilih sumbu dan seri → buat grafik. |
| `engineering-math` | Tulis rumus dan parameter → hitung atau plot → periksa hasil. |
| `engineering-units` | Pilih besaran dan satuan asal/tujuan → masukkan nilai → lihat konversi. |
| `engineering-code` | Masukkan kode atau data → pilih operasi yang tersedia → cek hasil transformasi. |
| `engineering-diagrams` | Tulis atau edit sumber diagram → render → koreksi sintaks atau ekspor hasil. |
| `engineering-cad` | Buka alat model 3D/CAD → pilih operasi dan masukannya → tinjau model atau gambar. |
| `engineering-lubrication` | Pilih perhitungan oli/pelumas → isi data dan satuan → periksa hasil. |
| `engineering-fluid` | Pilih perhitungan aliran/hidrolik → isi parameter → periksa hasil. |
| `engineering-thermal` | Pilih perhitungan panas atau pendingin → isi parameter → periksa hasil. |
| `engineering-structures` | Pilih kasus balok/roda gigi → isi beban atau geometri → periksa hasil. |
| `engineering-motors` | Pilih kasus motor/listrik → isi parameter → periksa hasil. |
| `engineering-instrumentation` | Pilih sensor atau rangkaian yang tersedia → isi parameter → periksa hasil. |
| `engineering-concrete` | Pilih perhitungan beton/besi → isi dimensi atau spesifikasi → periksa hasil. |
| `engineering-hydraulic` | Pilih silinder, pipa, akumulator atau press → isi parameter → periksa hasil. |
| `engineering-workbook` | Buka Excel → pilih sheet dan range/kolom → tinjau data dan buat grafik. |

## Media, foto dan rapat

```mermaid
flowchart TD
    A["Media"] --> B["Olah file atau hapus latar foto"]
    B --> C["Pilih opsi dan jalur pemrosesan"]
    C --> D["Pratinjau lalu unduh"]
    A --> E["Photobox"]
    E --> F["Pilih sesi sendiri atau bersama"]
    F --> G["Ambil foto, susun hasil, unduh"]
    A --> H["Ruang Video atau tautan undangan"]
    H --> I["Pratinjau perangkat dan masuk"]
    I --> J["Rapat aktif"]
    J --> K["Chat, berbagi layar, efek atau rekam"]
    K --> J
    J --> L["Kecilkan rapat tertanam"]
    L -->|Buka kembali| J
    J --> M["Keluar dan simpan rekaman bila ada"]
```

| Alat | Alur |
|---|---|
| `media` | Tambah sumber audio/video → pilih kompres video ke MP4, potong video, atau ekstrak MP3 → proses → unduh. |
| `image-optimizer` | Tambah gambar → atur format, ukuran, kualitas atau watermark → optimalkan → unduh hasil. |
| `background-remover` | Tambah gambar → pilih pemrosesan lokal atau withoutBG → setujui untuk mode cloud → periksa hasil dan unduh. |
| `photobox` | Pilih sendiri atau ruang bersama → beri izin kamera → pilih tampilan dan ambil foto → tinjau kolase atau keluaran media. Ruang bersama memakai WebRTC dengan cadangan pratinjau lewat WebSocket. [Audit Photobox](PHOTOBOX-AUDIT.md). |
| `video-room` | Buat ruang atau buka undangan → atur perangkat sebelum masuk → kelola mikrofon/kamera, chat, peserta, blur, berbagi layar beserta audio bila browser mendukung, pointer, game Tic-tac-toe, dan rekam lokal → kecilkan, pulihkan atau keluar. [Panduan Ruang Video](VIDEO-ROOM.md). |

## Game, belajar dan Clipboard

```mermaid
flowchart LR
    A["Pilih aktivitas"] --> B["Game lokal atau aktivitas belajar"]
    B --> C["Atur sesi dan mainkan"]
    A --> D["Arcade"]
    D --> E["Buka game dan pakai kontrol"]
    A --> F["Game Multiplayer atau Clipboard Langsung"]
    F --> G["Buat ruang atau masuk via undangan"]
    G --> H["Bermain atau kirim klip ke ruang"]
    H --> I["Keluar atau tutup ruang"]
```

| Alat | Alur |
|---|---|
| `games` | Pilih Sudoku, 2048 atau Zip → mainkan → mulai ulang atau ganti game. |
| `multiplayer-games` | Buat atau gabung ruang → bagikan undangan dan tunggu peserta → mainkan game yang tersedia → ulangi atau keluar. |
| `embed-arcade` | Buka katalog arcade → pilih game → buka pemutar game yang tersedia → kembali ke katalog. |
| `live-clipboard` | Buat atau gabung lewat undangan → kirim teks/gambar → penerima menyalin atau memakai hasil → keluar saat selesai. |
| `education-groups` | Masukkan daftar nama → pilih jumlah atau ukuran grup → acak → salin hasil. |
| `study-cards` | Buat/impor kartu → pilih belajar atau kuis → lihat jawaban dan periksa hasil. |
| `spin-wheel` | Isi pilihan → putar → lihat hasil undian dan atur daftar sebelum putaran berikutnya. |

## Utilitas dan data situs

```mermaid
flowchart TD
    A["Utilitas"] --> B["Isi data, pilih aksi, salin atau ekspor hasil"]
    A --> C["Buka workspace lokal"]
    C --> D["Tambah, ubah atau cari data"]
    D --> E["Ekspor cadangan jika perlu pindah perangkat"]
    A --> F["Backup Lokal"]
    F --> E
    F --> G["Pilih file cadangan"]
    G --> H{"Validasi dan pratinjau lolos?"}
    H -->|Tidak| G
    H -->|Ya| I["Konfirmasi pemulihan data yang didukung"]
    A --> J["Footer bantuan"]
    J --> K["Buka panduan, laporkan bug, atau usulkan fitur"]
```

| Alat | Alur |
|---|---|
| `calculator` | Masukkan ekspresi → jalankan kalkulasi → periksa hasil atau perbaiki ekspresi. |
| `link-shortener` | Masukkan URL valid → buat tautan pendek lewat server → salin dan bagikan. |
| `password-generator` | Pilih panjang dan karakter → buat password secara lokal → salin hasil. |
| `age-calculator` | Isi tanggal lahir dan tanggal acuan → lihat umur kalender dan ulang tahun berikutnya. |
| `terbilang` | Masukkan angka → periksa bentuk terbilang → salin. |
| `dev-utilities` | Pilih konversi timestamp, UUID atau cron → isi input bila diperlukan → salin hasil. |
| `world-clock` | Pilih zona waktu → bandingkan jam atau konversi waktu rapat. |
| `date-workday` | Pilih tanggal, aturan akhir pekan dan hari libur → hitung selisih atau hari kerja. |
| `timer-stopwatch` | Atur durasi dan mulai timer, atau mulai stopwatch → jeda/lanjutkan atau reset. Aktifkan notifikasi bila diinginkan dan browser mengizinkan. |
| `todo-habits` | Tambah tugas/kebiasaan → tandai progres → ekspor data bila diperlukan. |
| `quick-notes` | Buat atau buka catatan → edit, beri tag, sematkan atau cari → ekspor teks/Markdown. |
| `itinerary` | Susun jadwal perjalanan → tambahkan rencana per hari → simpan atau unduh itinerary TXT. Data yang didukung ikut Backup Lokal. |
| `friendship-tracker` | Buka dari akses tahun di footer → catat dan tinjau data lokal → gunakan analisis AI opsional setelah persetujuan. |
| `site-backup` | Ekspor data situs yang didukung, atau pilih file cadangan → validasi dan tinjau isinya → konfirmasi pemulihan. |

Preferensi bahasa dan tema dapat diubah dari header. Tema musiman mengikuti konfigurasi situs. Jika browser menyediakan pemasangan PWA, pengguna dapat membukanya dari perangkat dan memakai fitur lokal yang sudah tersedia di cache. Fitur jaringan tetap mengikuti ketersediaan koneksi. Untuk kanal masukan, lihat [alur formulir GitHub ke Jira](FEATURE-REQUESTS.md).

Saat menambah alat atau mengubah mode, perbarui entri ID, prasyarat, hasil, dan cabang pemulihannya di halaman ini. Jika data meninggalkan browser, sebutkan tindakan yang memicu pengiriman dan persetujuan yang berlaku.
