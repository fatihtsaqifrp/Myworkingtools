<div align="center">

<img src="public/favicon.svg" width="64" alt="">

# fatihworkingtools

[![Lisensi MIT](https://img.shields.io/badge/Lisensi-MIT-2563eb?style=flat-square)](LICENSE)

**Dokumen, keuangan, kesehatan, dan alat teknik dalam satu aplikasi web.**

[Buka aplikasi ↗](https://tools.luminaspace.id/)　 ·　 [Wiki](https://github.com/fatihtsaqifrp/Myworkingtools/wiki/Home)　 ·　 [Roadmap](https://github.com/fatihtsaqifrp/Myworkingtools/wiki/Roadmap)　 ·　 [Riwayat perubahan](CHANGELOG.md)

</div>

## Mulai di sini

| Saya ingin… | Panduan |
| --- | --- |
| Mencoba aplikasi sebagai tamu | [Demo Working Tools](docs/WTP-DEMO.md) |
| Mencari alat | [Katalog lengkap](https://github.com/fatihtsaqifrp/Myworkingtools/wiki/Daftar-Fitur-dan-Modul) · [Dokumen dan PDF](https://github.com/fatihtsaqifrp/Myworkingtools/wiki/Dokumen-dan-PDF) · [Keuangan](https://github.com/fatihtsaqifrp/Myworkingtools/wiki/Keuangan) · [Pelacak siklus](https://github.com/fatihtsaqifrp/Myworkingtools/wiki/Pelacak-Siklus) |
| Memindahkan data | [Cadangan dan privasi](https://github.com/fatihtsaqifrp/Myworkingtools/wiki/Cadangan-dan-Privasi) · [Bantuan](https://github.com/fatihtsaqifrp/Myworkingtools/wiki/Bantuan) |
| Bertanya atau berbagi ide | [Tanya jawab](https://github.com/fatihtsaqifrp/Myworkingtools/discussions/categories/q-a) · [Ide komunitas](https://github.com/fatihtsaqifrp/Myworkingtools/discussions/categories/ideas) · [Semua diskusi](https://github.com/fatihtsaqifrp/Myworkingtools/discussions) |
| Memantau pekerjaan | [Papan progres](https://github.com/users/fatihtsaqifrp/projects/1/views/2) · [Milestones](https://github.com/fatihtsaqifrp/Myworkingtools/milestones) · [Roadmap](https://github.com/fatihtsaqifrp/Myworkingtools/wiki/Roadmap) |
| Melaporkan kendala atau mengusulkan fitur | [Cari Issue](https://github.com/fatihtsaqifrp/Myworkingtools/issues) · [Buat laporan](https://github.com/fatihtsaqifrp/Myworkingtools/issues/new/choose) |
| Mengembangkan aplikasi | [Mulai berkontribusi](CONTRIBUTING.md) · [Pull requests](https://github.com/fatihtsaqifrp/Myworkingtools/pulls) · [Actions](https://github.com/fatihtsaqifrp/Myworkingtools/actions) |
| Menjalankan layanan | [Arsitektur](docs/ARCHITECTURE.md) · [API](docs/API.md) · [Deploy ke Render](docs/DEPLOYMENT.md) |
| Alur pengguna | [Flowchart semua fitur](docs/FEATURE-FLOWS.md) |
| Masukan pengguna | [Alur usulan fitur dan sinkronisasi Jira](docs/FEATURE-REQUESTS.md) |

Sebagian besar alat berjalan di browser. Fitur tertentu menggunakan layanan daring. Periksa pemberitahuan di tiap alat sebelum memproses berkas pribadi.

Waktu proses aktual ditampilkan setelah pekerjaan selesai, tetapi tidak dapat dijamin di bawah satu menit untuk semua file. Ukuran/jumlah file, WASM yang perlu dimuat pertama kali, memori, dan kecepatan perangkat memengaruhi hasil.

## Versi aplikasi

Setiap kali aplikasi dibuka, versi empat angka dicetak di browser console, misalnya `1.0.0.0`.

Format versi adalah `perubahan-besar.kategori.modul.update`:

1. **Angka pertama** naik untuk perubahan besar aplikasi.
2. **Angka kedua** naik untuk perubahan besar pada kategori/modul utama.
3. **Angka ketiga** naik untuk perubahan kecil pada modul.
4. **Angka keempat** naik otomatis pada setiap commit.

Setelah clone repo, aktifkan hook Git satu kali dengan `npm run setup:hooks`. Commit biasa otomatis menaikkan angka keempat dan menambahkan versi ke pesan commit, misalnya `[v1.0.0.1] Update photobox`. Untuk menaikkan tingkat perubahan tertentu, set `APP_VERSION_BUMP` saat commit, misalnya `APP_VERSION_BUMP=module git commit -m "Update photobox"`. Nilai yang didukung: `major`, `category`, `module`, dan `update`. Setiap kenaikan tingkat akan mengatur ulang angka di sebelah kanannya ke `0`. Hook `post-commit` mencatat tanggal, hash, versi, dan pesan commit ke `CHANGELOG.md`; perubahan changelog muncul di working tree dan perlu ikut commit sebelum push. Lihat aturan lengkap di bagian **Alur Kerja Git, Aturan Push & Konvensi Versi**. Jangan gunakan `--no-verify`, kecuali darurat dan perubahan versi/log dicatat manual.

Versi tampil di footer global sehingga terlihat di semua modul, dan dicetak ke console saat app dimuat. Worker JavaScript dimuat saat digunakan. Worker Smart Mailing dan PDF.js dapat tersedia offline setelah dimuat dan disimpan di cache PWA. Worker lain mengikuti aturan cache fitur masing-masing. File WebAssembly/model besar juga dimuat saat fitur terkait pertama kali digunakan.

## Alur Kerja Git, Aturan Push & Konvensi Versi

### Setup setelah clone

Jalankan sekali dari root repo agar Git memakai hook yang menjaga nomor versi dan log perubahan:

```bash
npm install
npm run setup:hooks
```

Skrip setup mengatur `core.hooksPath` ke `.githooks`. Jika clone baru dipindahkan atau dibuat ulang, jalankan setup lagi.

### Versi empat angka

Format versi aplikasi ialah `major.category.module.update`. Commit biasa menaikkan angka keempat otomatis. Gunakan tingkat yang sesuai saat commit:

```bash
# Perubahan kecil pada satu alat atau modul
APP_VERSION_BUMP=module git commit -m "Perbaiki ekspor audio"

# Penambahan kategori atau gelombang fitur besar
APP_VERSION_BUMP=category git commit -m "Tambahkan kategori alat baru"

# Perubahan arsitektur besar
APP_VERSION_BUMP=major git commit -m "Ubah arsitektur pemrosesan dokumen"
```

`update` adalah nilai default. Saat tingkat dinaikkan, angka di sebelah kanannya direset ke nol. Hook `commit-msg` menambahkan prefix `[vX.X.X.X]`; hook `post-commit` menambahkan baris riwayat baru ke `CHANGELOG.md`. Karena Git tidak dapat memasukkan hash commit ke commit yang sama sebelum hash tersebut ada, `post-commit` memperbarui working tree. Stage dan commit perubahan `CHANGELOG.md` itu sebelum push. Pesan khusus `chore(changelog): checkpoint generated history` menyimpan entri yang dibuat hook tanpa membuat rantai commit pencatat tanpa akhir; commit checkpoint ini adalah satu-satunya yang tidak mencatat dirinya sendiri.

### Branch, build, merge, dan push

Kerjakan perubahan di branch terpisah bernama `feat/...` atau `fix/...`. Jangan mengubah histori yang sudah dipush dengan rebase atau force push. Alur standar:

```bash
git switch main
git pull --ff-only origin main
git switch -c feat/nama-perubahan
# ubah kode dan dokumentasi
npm run build
git add .
git commit -m "Jelaskan perubahan"
# stage CHANGELOG.md yang dibuat hook, bila belum termasuk commit
git add CHANGELOG.md
git commit -m "chore(changelog): checkpoint generated history"
git switch main
git pull --ff-only origin main
git merge --ff-only feat/nama-perubahan
git push origin main
```

Push ke `main` memicu auto-deploy Render sesuai `render.yaml`. Pastikan build berhasil, branch main mutakhir, dan changelog tercatat sebelum push. Jangan gunakan `git commit --no-verify` atau `git push --force`; gunakan hanya saat darurat, lalu pulihkan prefix versi dan changelog secara manual sebelum deploy.

Riwayat commit lengkap tersedia di [`CHANGELOG.md`](CHANGELOG.md). Dokumen teknis terstruktur: [arsitektur](docs/ARCHITECTURE.md), [deploy Render](docs/DEPLOYMENT.md), dan [API server](docs/API.md).

### Sinkronisasi GitHub Wiki dan roadmap Issues

Ubah halaman di `wiki-pages/` dan jalankan `node scripts/check-wiki.mjs`. Setelah perubahan masuk ke `main`, pengelola dengan akses tulis dapat menerbitkan Wiki lewat Git. Perintah roadmap terpisah memerlukan GitHub CLI yang sudah login.

```bash
npm run wiki:sync
# Opsional jika label atau issue awal perlu dibuat
npm run github:roadmap
```

`wiki:sync` menerbitkan halaman yang ada di `wiki-pages/` dan menyalin `CHANGELOG.md` ke halaman Wiki. `github:roadmap` membuat label standar dan enam issue roadmap; skrip memeriksa judul yang sudah ada agar aman dijalankan ulang.

---

## ⚡ Arsitektur & Rekayasa Performa Tinggi

1. **Chunked Tree-Merging (Divide & Conquer)**:
   - Menghindari bottleneck internal tabel objek `pdf-lib` saat menyatukan ribuan halaman.
   - Menggabungkan halaman ke dalam *intermediate buffer* (per 250–500 halaman) terlebih dahulu, lalu menyatukan pohon dokumen di level kedua (*final consolidation*).

2. **Dedicated Web Workers & Transferable Objects**:
   - Operasi berat seperti Merge, Split, Watermark, dan konversi gambar dijalankan di latar belakang menggunakan *Web Worker*.
   - Menggunakan `Transferable Objects` (`ArrayBuffer`) untuk memindahkan data antar-thread tanpa overhead duplikasi memori (*zero-copy transfer*).

3. **Menjaga Kualitas Dokumen**:
   - Tidak pernah melakukan kompresi ulang gambar raster saat operasi merge/split, menjaga kualitas asli dokumen 100%.
   - Preview dan konversi halaman membersihkan canvas setelah pemakaian untuk mengurangi penggunaan memori.

4. **Progress Bar & Telemetri Real-Time**:
   - Menghitung kecepatan proses secara langsung (`halaman/detik`).
   - Stopwatch durasi pengerjaan, estimasi waktu tersisa (ETA), dan ringkasan total waktu setelah selesai.
   - Operasi yang mendukungnya menyediakan tombol pembatalan.

5. **PWA**:
   - Menggunakan `vite-plugin-pwa`; app shell di-precache dan aset fitur opsional dimuat saat digunakan agar ukuran unduhan awal tetap kecil.
   - Dapat diinstal sebagai aplikasi desktop atau mobile. OCR berjalan lokal dengan PaddleOCR atau melalui OCR.space setelah persetujuan.

---

## 🛠️ Daftar Fitur Inti

| Alat | Deskripsi & Keunggulan |
| :--- | :--- |
| **1. Super Merge PDF** | Gabungkan beberapa file dengan *Natural Alphanumeric Sort* (A-Z, 1, 2, 10...), drag-and-drop folder, stopwatch durasi, dan auto-download. |
| **2. Batch Split PDF** | Pisah PDF berdasarkan rentang (`1-5, 8, 10-20`), per X halaman, atau ekstrak semua halaman. Otomatis dikemas dalam file **.ZIP** via `jszip`. |
| **3. Atur & Gabungkan Halaman PDF** | Lepas PDF untuk menambahkan halaman, seret thumbnail untuk menyusun urutan, buka pratinjau besar, putar, dan hapus halaman. |
| **4. Crop PDF** | Pratinjau halaman dan sesuaikan margin crop. Area potong dapat diterapkan ke semua halaman dan diekspor sebagai PDF. |
| **5. Sign & Stamp PDF** | Gambar tanda tangan, unggah PNG transparan, atau buat stempel teks; seret langsung di pratinjau PDF yang dapat diperbesar untuk menentukan posisi. |
| **6. Batch Compress PDF** | Perkecil ukuran PDF hasil scan dengan 3 tingkat kompresi: **Ringan** (DPI 150), **Sedang/Rekomendasi** (DPI 100), atau **Ekstrem** (DPI 72, hemat s/d 85%). |
| **7. Images ke PDF** | Ubah ratusan foto/gambar (JPG, PNG, WebP) menjadi satu dokumen PDF rapi dengan opsi ukuran A4 atau menyesuaikan dimensi gambar (*fit*). |
| **8. PDF ke Images (ZIP)** | Ekstrak setiap lembar halaman PDF menjadi file gambar beresolusi tinggi (JPG/PNG) dan otomatis diunduh dalam file `.zip`. |
| **9. Watermark & Nomor Halaman** | Tambahkan cap teks dan nomor halaman otomatis, lalu seret keduanya langsung di pratinjau PDF yang dapat diperbesar. |
| **10. Protect & Redact PDF** | Sensor (*redact*) area informasi rahasia secara permanen (menutup teks agar tidak bisa disalin) serta fitur dekripsi/buka proteksi PDF. |
| **11. OCR Scanner** | Ekstrak teks dari gambar atau PDF dengan PaddleOCR lokal atau OCR.space Engine 3. |
| **12. Excel & CSV Merger** | Gabungkan CSV/XLS/XLSX, normalisasi teks, deduplikasi kolom, dan ekspor CSV/XLSX. |
| **13. Bulk Image Optimizer** | Kompres dan ubah format gambar, resize, watermark teks/logo, lalu unduh ZIP. |
| **14. QR & Barcode Generator** | Buat QR/Code 128 dari teks, CSV, atau Excel dan susun sebagai PDF A4. |
| **15. DOCX Mail Merge** | Isi template Word dari CSV/Excel lalu unduh dokumen personalisasi dalam ZIP. |
| **16. Audio & Video Tools** | Kompres MP4, trim klip, atau ekstrak MP3 dengan FFmpeg WebAssembly. |
| **17. Background Remover & OCR** | Hapus latar foto melalui API cloud withoutBG atau proses gratis secara lokal; OCR gambar massal mendukung PaddleOCR lokal dan OCR.space. |
| **18. Scientific Calculator** | Kalkulator ilmiah lokal dengan fungsi trigonometri (DEG/RAD), logaritma, akar, pangkat, faktorial, konstanta, dan riwayat perhitungan. |
| **19. Mini Games** | Main Sudoku, 2048, Zip, Patches (susun patch warna dengan drag-and-drop), dan Queens langsung di browser tanpa backend. Satu kartu **Permainan** membuka tab Game Lokal, Multiplayer, dan Game Web. Tab Game Web menampilkan sematan LifeSim dan karya Putu di itch.io langsung di halaman setelah judul dipilih. |
| **20. Keuangan Pribadi & Perusahaan** | Dua menu terpisah untuk buku lokal personal dan perusahaan, dengan halaman ringkasan, transaksi, akun, aset, utang, analisis, laporan, serta impor CSV transaksi dengan pratinjau, validasi, dan pencegahan duplikat. |
| **21. Bagi Tagihan** | Analisis foto/PDF bon dengan Gemini AI untuk mengambil nama dan jumlah item, PPN/pajak, layanan, tip, diskon, subtotal, dan total. Periksa hasilnya, tentukan siapa berbagi item, bagikan rincian, atau unduh laporan PDF bergrafik. |
| **22. AI Research Studio** | Baca beberapa PDF di browser, tanya dokumen dengan konteks halaman relevan dan sitasi, buat rangkuman, flashcards, mindmap Mermaid, parafrase, dan draft presentasi PPTX. Memakai Gemini melalui backend dengan API key dari environment server. |
| **23. Draft & Otomasi Logbook iLogbook** | Susun draft dengan Gemini dan olah workbook di Web Worker browser. Setelah ditinjau, unggah workbook ke Chromium headless di Render untuk mengisi form; pengguna memasukkan akun, menyelesaikan CAPTCHA, memeriksa mode uji, dan memilih submit. Tersedia pada menu Kesehatan. |
| **24. Pemendek Link** | Buat link singkat dengan akhiran acak atau custom. Pemetaan disimpan sementara di memori server dan hilang saat server restart/deploy. |
| **25. Photobox** | Ambil Live Photo, pilih template grid termasuk empat desain baru, tambahkan efek flash putih opsional, lalu unduh hasil sebagai grid JPEG atau MP4. |
| **Ruang Video** | Rapat lewat tautan, berbagi layar dengan pointer, blur latar, dan rekam di perangkat. Perlu layanan LiveKit yang dikonfigurasi di server. [Panduan Ruang Video](docs/VIDEO-ROOM.md) |
| **26. Pembuat Password** | Buat password acak secara lokal dengan Web Crypto, pilih panjang dan jenis karakter, lalu salin atau unduh sebagai teks. |
| **27. Kalkulator Usia** | Hitung usia tahun/bulan/hari, total hari, dan ulang tahun berikutnya dari tanggal kalender secara lokal. |
| **28. Terbilang** | Ubah angka menjadi kata Bahasa Indonesia, termasuk desimal dan akhiran rupiah. |
| **29. Timestamp, UUID & Cron** | Konversi epoch, buat UUID v4, dan jelaskan jadwal cron lima kolom. |
| **30. Jam Dunia & Zona Waktu** | Bandingkan jam kota dan konversi jadwal rapat lintas zona dengan aturan DST browser. |
| **31. To-do & Habit Tracker** | Atur daftar tugas, centang kebiasaan harian, lihat streak, dan ekspor data lokal ke JSON/CSV. |
| **32. Catatan Cepat** | Tulis dan cari catatan Markdown lokal, kelola tag/sematan, lalu ekspor MD/TXT. |
| **33. Timer & Stopwatch** | Jalankan hitung mundur atau stopwatch lokal yang akurat saat tab berada di latar. |
| **34. Kalkulator Tanggal & Hari Kerja** | Hitung selisih tanggal atau tambah hari kerja dengan akhir pekan dan hari libur kustom. |
| **35. Konversi Satuan Laboratorium** | Ubah satuan glukosa, kreatinin, kolesterol, hemoglobin, dan HbA1c di submenu Fungsi Organ & Lab. Konversi lokal, tanpa menyimpan hasil pasien. |
| **36. Personalisasi Dashboard** | Tandai favorit dan buka menu Favorit khusus, buka 8 alat terakhir, urutkan saran menurut profesi tanpa menyembunyikan alat, dan cari alat lewat Ctrl/Cmd+K atau kolom pencarian di perangkat sentuh. Kartu subkategori memakai lebar dan tinggi yang konsisten. Pengaturan ikut backup lokal. |
| **37. Pengacak Kelompok & Undian** | Tempel nama atau impor CSV/Excel, bagi secara seimbang berdasarkan jumlah kelompok atau ukuran, ulangi dengan seed, dan ekspor CSV/JSON. Semua berjalan lokal. |
| **38. Invoice & Kwitansi** | Buat invoice atau kwitansi dengan item, diskon, tarif pajak pilihanmu, pembulatan transparan, draf lokal, logo/TTD opsional, dan PDF A4. |
| **39. Lihat & Hapus Metadata PDF** | Periksa Info/XMP umum lalu simpan salinan tanpa metadata tersebut; proses lokal dan hasil dibaca ulang. |
| **40. Kartu Belajar & Kuis** | Buat kartu pertanyaan-jawaban, tambah banyak sekaligus, belajar dengan kartu balik, dan uji ingatan lewat kuis. Data tersimpan lokal, ikut backup, dan dapat diimpor/ekspor sebagai JSON. |
| **41. Spin Wheel · Roda Pilihan** | Tulis 2–16 pilihan lalu putar roda untuk menentukan nama, menu, atau giliran secara acak. Berjalan lokal tanpa menyimpan daftar. |
| **42. Universal Clipboard & Live Drop** | Pasangkan perangkat pakai link atau QR, atau masukkan PIN dan kunci undangan. Kirim teks dan screenshot terenkripsi AES-GCM, salin atau unduh hasil, dan hapus sesi dari perangkat yang terhubung. |
| **43. Mini Games Multiplayer** | Buka tab Multiplayer dari kartu Permainan. Mainkan Tarik Tambang, Kapal Perang, Susun 4, Duel Refleks, Lantai Dansa, Kanvas Kartu Pos, dan Bom Waktu untuk 2–8 pemain dengan lobi dan skor langsung. |

**Smart Mailing — Cetak Alamat Surat** tersedia di Lainnya. Kelola buku alamat, template dalam mm, antrean banyak penerima, PDF vektor, dan riwayat lokal. Lihat [panduan Smart Mailing](docs/SMART-MAILING.md) untuk impor seed privat, kalibrasi, dan pencarian alamat publik.

### Suite dan modul tambahan

Modul-modul ini terdaftar sebagai alat khusus di dashboard. Navigasi modul Engineering dan Kesehatan dipisahkan agar masing-masing alat dapat ditemukan langsung.

| Suite / modul | Fitur |
| :--- | :--- |
| **Konversi Dokumen** | Ubah PDF, Word, Excel/CSV, PowerPoint, dan gambar ke format lain; mode lokal atau CloudConvert sesuai konfigurasi dan pilihan pengguna. |
| **Office Suite** | Ruang kerja lokal untuk dokumen, spreadsheet, dan presentasi. Editor Docs memiliki pustaka template BRD, FSD, notulen, laporan mingguan, checklist UAT, dan surat tugas; template bisa disunting, disimpan, diimpor/ekspor, lalu diisi. Dokumen dapat diunduh sebagai DOCX/Markdown atau dicetak dan disimpan sebagai PDF. Editor dapat membuka DOCX, PDF berbasis teks, TXT, dan Markdown; penyuntingan, pembanding teks lokal, dan pemeriksaan kemiripan web tersedia dalam satu alur. |
| **AI Research Studio** | Notebook riset dengan daftar sumber PDF dan catatan, pilihan sumber aktif, chat berbasis halaman relevan dengan sitasi, serta Studio untuk rangkuman, flashcards, mindmap, parafrase, dan draft presentasi. Ekstraksi PDF berjalan lokal; analisis diproses sebagai job server yang bisa dipantau/dibatalkan, memakai `GEMINI_RESEARCH_API_KEY` (terpisah dari key Split Bill). |
| **Engineering Suite** | Menu khusus untuk Grafik Data, Grafik & Rumus, Konversi Satuan, Kode & Data, Diagram, Model 3D/CAD, Oli & Pelumas, Aliran & Hidrolik, Panas & Pendingin, Balok & Roda Gigi, Motor & Listrik, Sensor & Elektronika, serta Beton & Besi. |
| **Kalkulator Hidrolik** | Hitung silinder, tekanan/ketebalan pipa, kapasitas akumulator, dan kebutuhan mesin press. Hasilnya merupakan perkiraan rekayasa dan perlu diverifikasi terhadap standar desain yang berlaku. |
| **Buka Excel & Buat Grafik** | Baca workbook banyak-sheet, tampilkan data dan rumus, gambar tertanam, lalu pilih kolom untuk membuat grafik lokal. |
| **Alat Bantu Klinis** | Enam kategori: Cairan & Diare, Obstetri, Emergency, Status Gizi, Dosis & Farmakologi, dan Fungsi Organ & Lab. Mencakup balance dan rumatan cairan, rehidrasi diare, tetesan infus, siklus/HPL, taksiran berat janin, APGAR, GCS, qSOFA, NEWS2, Parkland, Alvarado, IMT/BBI Broca, BMR/TDEE, syringe pump, BSA, Cockcroft–Gault, eGFR CKD-EPI 2021, konversi satuan lab, koreksi lab, MAP, dan interpretasi awal AGD. Perhitungan berlangsung di browser; bukan pengganti penilaian klinis. |
| **Document Scanner** | Pindai melalui kamera atau foto, atur empat sudut crop perspektif, filter tiap halaman, susun halaman, dan ekspor PDF/ZIP lokal. Halaman hanya dikirim ke OCR.space setelah pengguna memilih OCR dan menyetujui konfirmasi. |
| **Pelacak Siklus Menstruasi Personal (.ics)** | Catat aliran dan gejala per hari di kalender, serta simpan rentang siklus terpisah untuk analisis. Riwayat lokal dapat dicadangkan dan diekspor sebagai iCalendar (`.ics`) langsung di browser. Tidak ada API atau database. |
| **Keuangan Pribadi** | Menu sendiri dengan halaman Ringkasan, Transaksi (termasuk impor CSV), Rekening, Investasi, Utang & Cicilan, Analisis, dan Laporan PDF. |
| **Keuangan Perusahaan** | Menu sendiri dengan halaman Dashboard, Jurnal & Transaksi (termasuk impor CSV), Kas & Akun, Aset, Utang & Modal, Analisis, dan Laporan. |
| **AI Analisis & Prompt Keuangan** | Analisis edukatif berbasis ringkasan agregat buku/profil aktif: arus kas, pengeluaran per kategori, saldo rekening, portofolio, dan kewajiban. Tersedia prompt audit arus kas, pelunasan utang, kesehatan keuangan, dan ringkasan usaha serta prompt bebas. |

### Easter egg: Friendship & Relationship Tracker

- Modul ini sengaja tidak tercantum di katalog dashboard atau navigasi utama. Buka dengan mengeklik tahun **2026** pada footer.
- Tambahkan kontak dengan kategori bebas, lalu catat tanggal, status, intensitas, dan refleksi kejadian. Kontak dan riwayat disimpan di `localStorage` browser; tersedia backup/import JSON. Data tidak tersinkron antarperangkat dan dapat hilang saat data situs dibersihkan.
- Ringkasan status, skor 0–100, streak, distribusi tag, serta heatmap dihitung di perangkat berdasarkan catatan yang tersedia. Skor adalah alat refleksi subjektif, bukan ukuran ilmiah atau penilaian atas orang lain.
- Analisis AI bersifat opsional dan memerlukan persetujuan eksplisit. Hanya kategori, statistik, tanggal, status, intensitas, dan catatan untuk kontak aktif dikirim ke `POST /api/ai/relationship`; nama kontak tidak dikirim. Teks catatan bebas dapat memuat informasi pengenal, jadi hapus detail sensitif sebelum analisis. Server memakai `GEMINI_API_KEY` dari environment; key tidak ada di frontend. Hasil AI bukan diagnosis dan tidak dapat mengetahui niat/perasaan orang lain.

### Keuangan & Pembukuan

- Dashboard menampilkan **Keuangan Pribadi** dan **Keuangan Perusahaan** sebagai dua menu berbeda. Masing-masing membuka area dan navigasi sendiri; tidak ada sakelar buku personal/usaha di dalam satu halaman. Buat profil orang di menu personal dan profil badan usaha di menu perusahaan. Catatan kedua buku tersimpan lokal di perangkat dan difilter terpisah.
- Setiap area punya menu halaman. **Ringkasan/Dashboard** menunjukkan pemasukan, pengeluaran/beban, perubahan kas atau laba-rugi, kewajiban, kekayaan/aset bersih, saldo per rekening, dan ringkasan utang. **Transaksi/Jurnal** digunakan untuk input dan melihat catatan. **Rekening/Kas & akun** mengatur profil, saldo awal, rekening, kartu, dan kewajiban. **Investasi/Aset** menampilkan portofolio. **Utang** punya daftar saldo, tanggal jatuh tempo, target cicilan, dan input pembayaran. **Analisis** menampilkan kategori, transaksi/beban terbesar, tren enam bulan, dan komposisi aset. **Laporan** membuat PDF.
- Buat beberapa rekening per profil, misalnya rekening bank yang berbeda, kas, atau e-wallet. Setiap rekening punya saldo awal dan saldo berjalan sendiri. Pemasukan, pengeluaran, serta hasil penjualan/pembelian aset menunjuk rekening terkait; transfer antar rekening mengurangi saldo sumber dan menambah saldo tujuan tanpa dihitung sebagai pemasukan atau pengeluaran.
- Buat akun kewajiban bertipe kartu kredit atau pinjaman dengan saldo utang berjalan, tanggal jatuh tempo, dan target cicilan bulanan opsional. Belanja dengan memilih kartu kredit menambah pengeluaran dan saldo terutang kartu tersebut. Pencatatan pembayaran meminta total yang dibayar serta bagian pokok; selisihnya dicatat sebagai bunga/biaya. Pinjaman baru menambah kas dan saldo utang sekaligus.
- Ringkasan membedakan perubahan kas, beban, dan kewajiban. Kekayaan bersih dihitung dari saldo rekening kas ditambah investasi, dikurangi saldo utang/kartu. Pembayaran pokok mengurangi kas dan utang; hanya bunga/biaya pembayaran yang menjadi beban, sehingga pokok tidak dihitung sebagai pengeluaran kedua kali. Pembelian dengan kartu dicatat sebagai beban saat transaksi, dan tidak mengurangi kas lagi ketika tagihan dibayar.
- Catat pembelian dan penjualan saham Indonesia, reksa dana, atau emas. Saham dan reksa dana memakai kode/nama aset serta jumlah unit; harga reksa dana/NAB dapat diperbarui manual. Transaksi aset mencatat rekening kas sumber/tujuan, jumlah, dan harga unit; saldo posisi dihitung dari riwayat dengan biaya perolehan rata-rata tertimbang.
- Filter periode dapat memakai bulan, kuartal, tahun, rentang tanggal khusus, atau seluruh tanggal. Ringkasan, analisis, daftar transaksi, dan laporan mengikuti periode terpilih; grafik analisis tetap menampilkan tren enam bulan terakhir sampai akhir periode. Analisis menampilkan peringkat kategori pengeluaran/beban beserta porsinya, transaksi terbesar, dan perbandingan nilai kas terhadap investasi. Nilai aset memakai harga tersimpan atau biaya perolehan sebagai nilai pengganti sampai harga diperbarui.
- Lampirkan bon JPG, PNG, atau PDF (maksimal 12 MB per berkas). Laporan PDF mengikuti periode terpilih dan dapat difilter per COA/kategori atau menampilkan semua COA. PDF berisi ringkasan, grafik tren/porsi pengeluaran, saldo akun, posisi investasi, transaksi atau jurnal debit-kredit, dan kewajiban; saat memfilter COA, transaksi dan angka hasil periode dibatasi ke kategori itu, sedangkan saldo akun tetap menunjukkan posisi penuh profil. Bon gambar diberi halaman lampiran; bon PDF disisipkan sebagai halaman asli bila didukung. Cadangan JSON dapat diunduh dan dipulihkan melalui kontrol di bagian atas modul.
- Harga saham memakai ticker BEI (contoh `BBCA`) dan harga emas per gram dapat diperbarui dari internet. Nilai reksa dana diperbarui manual memakai NAB per unit. Pembaruan internet dapat gagal karena koneksi, layanan sumber, atau batas browser; input harga manual tetap tersedia.

#### Penyimpanan, harga pasar, dan cakupan akuntansi

- Data buku, profil, harga, dan berkas bon disimpan di **IndexedDB browser pada perangkat ini**; aplikasi tidak menyinkronkan data ke server. Penghapusan data situs/browser dapat menghapus seluruh catatan. Unduh cadangan JSON sebelum pindah perangkat atau membersihkan penyimpanan.
- Harga emas spot IDR/gram diminta dari [XAUS](https://xaus.com/api/). Harga saham `.JK` diambil dari endpoint chart Yahoo Finance melalui [proxy CORS cors.dev](https://cors.dev/guides/yahoo-finance-api-cors). Ini harga referensi yang bisa terlambat atau berbeda dari harga transaksi; harga spot emas bukan penawaran toko dan bukan jaminan harga eksekusi. Waktu dan sumber kuotasi ditampilkan bila tersedia.
- Buku usaha menghasilkan jurnal debit-kredit seimbang untuk transaksi yang didukung dan laporan laba/rugi sederhana berbasis kas, termasuk laba/rugi terealisasi dari penjualan investasi. Akun kartu kredit/pinjaman mendukung saldo kewajiban, pencatatan pinjaman, pembayaran pokok, dan bunga/biaya. Data target cicilan dan jatuh tempo hanya pengingat yang dicatat; aplikasi tidak membuat tagihan otomatis atau menghitung bunga pinjaman. Ini bukan sistem akuntansi penuh: piutang, basis akrual, persediaan, penyusutan, pajak, dan penyesuaian formal tidak dihitung. Tinjau dan sesuaikan laporan sebelum dipakai untuk pelaporan resmi.
- Nilai aset dan grafik hanya mencerminkan transaksi yang dimasukkan pada profil terpilih. Isi saldo awal setiap rekening sesuai saldo saat mulai mencatat, lalu pilih rekening yang benar pada transaksi. Saldo awal investasi yang sudah dimiliki dapat dimasukkan sebagai transaksi pembelian dengan tanggal dan biaya perolehan awal agar estimasi kekayaan bermakna.
- AI Keuangan mengirim ringkasan agregat buku aktif ke endpoint server `/api/ai/finance` hanya saat pengguna memilih prompt atau mengirim pertanyaan. Deskripsi transaksi dan file bon tidak disertakan. Gemini memakai `GEMINI_RESEARCH_API_KEY` di environment server; key tidak berada di localStorage atau bundle browser. Jangan jalankan analisis pada data yang tidak ingin diproses layanan AI. Hasil tidak mengubah buku dan bukan nasihat keuangan profesional.
- AI Research Studio membaca teks PDF di browser. Saat analisis dijalankan, konteks sumber terpilih dikirim ke `/api/ai/research` dan diteruskan server ke Gemini memakai `GEMINI_RESEARCH_API_KEY` dari environment. Kutipan halaman adalah petunjuk untuk diperiksa pada sumber asli, bukan jaminan akurasi. API key tidak disimpan di browser dan tidak disertakan dalam bundle frontend.
- AI Research Studio dan AI Keuangan membuat job server singkat lalu memeriksa status lewat `/api/ai/jobs/:id`; ini menghindari request analisis panjang berakhir sebagai halaman timeout dari proxy Render. Job disimpan sementara di memori server dan kedaluwarsa setelah 10 menit.
- Pemeriksa kemiripan Office Suite membandingkan teks dengan dokumen `.txt`/`.md` lokal di Web Worker browser. Teks pembanding lokal tidak dikirim ke server. Pemeriksaan sumber web baru berjalan setelah pengguna memilih tombol cek atau mode otomatis; dokumen aktif (maksimal 18.000 karakter) dikirim ke `/api/ai/similarity`, dicari lewat Google Search Grounding melalui Gemini Interactions API (`gemini-3.8-flash`), lalu maksimal lima halaman publik yang dapat dibaca dibandingkan dengan n-gram/Jaccard. Hasil terakhir disimpan di localStorage. Cakupannya terbatas pada sumber yang ditemukan dan berhasil diambil, jadi skor bukan pemeriksaan menyeluruh atau jaminan bebas plagiarisme. Parafrase AI juga mengirim kalimat terpilih ke server. API key `GEMINI_SIMILARITY_API_KEY` hanya berada di environment backend.
- Office Suite membuka DOCX (format dan gambar tertentu dapat berubah saat diimpor), PDF yang memiliki teks terpilih, TXT, dan Markdown langsung di browser hingga 25 MB. PDF hasil scan tanpa lapisan teks perlu di-OCR terlebih dahulu. Setelah file dibuka, teks yang dapat dibaca masuk ke editor dan langsung bisa disunting, disimpan lokal, diekspor, atau diperiksa kemiripannya.

### Data kesehatan dan batas interpretasi

- Draft Logbook iLogbook membaca dan menulis workbook di Web Worker browser. Catatan dikirim ke endpoint AI Keuangan `/api/ai/finance` hanya setelah pengguna menyetujui; endpoint memakai Gemini melalui `GEMINI_RESEARCH_API_KEY`. Hapus identitas pasien sebelum mengirim. Untuk otomasi, pengguna mengunggah workbook ke layanan utama Render; workbook, kredensial iLogbook, dan sesi Playwright diproses sementara di memori server. CAPTCHA ditampilkan untuk dijawab pengguna. Selalu periksa hasil mode uji sebelum memilih submit final. Render Free dapat restart dan menghapus sesi/file sementara.

- Friendship & Relationship Tracker diakses lewat tahun pada footer, bukan katalog utama. Kontak dan log tersimpan lokal; skor/heatmap dihitung di browser. Analisis AI pada `/api/ai/relationship` meminta persetujuan sebelum mengirim kategori, statistik, tanggal, tag, intensitas, dan catatan yang dipilih. Nama tidak dikirim, tetapi teks catatan bebas dapat berisi informasi identitas; hapus informasi sensitif sebelum analisis. Backend memakai `GEMINI_API_KEY` yang sama dengan Split Bill.

- Pelacak siklus menyimpan tanggal, aliran, gejala, dan catatan hanya pada penyimpanan browser perangkat tersebut. Menghapus data situs/browser dapat menghapus riwayat; ekspor `.ics` dapat dipakai sebagai cadangan yang dikelola pengguna.
- Analisis pelacak menggunakan panduan umum FIGO untuk usia reproduktif: frekuensi siklus 24–38 hari, durasi perdarahan sampai 8 hari, dan variasi keteraturan yang dipengaruhi kelompok usia. Karena aplikasi tidak meminta umur, variasi lebih dari 9 hari ditampilkan sebagai pemantauan umum, bukan klasifikasi klinis individual. Interval 90 hari atau lebih tetap tercatat dan diberi pengingat untuk berdiskusi dengan tenaga kesehatan; [NHS menyarankan konsultasi setelah melewatkan tiga haid berturut-turut](https://www.nhs.uk/conditions/periods/). Lihat [revisi FIGO System 1 (2018)](https://obgyn.onlinelibrary.wiley.com/doi/full/10.1002/ijgo.12666).
- Tanggal ovulasi dan masa subur pada tracker adalah perkiraan kalender dan tidak dapat digunakan sebagai metode kontrasepsi. Perubahan pola yang mengkhawatirkan perlu dibahas dengan tenaga medis.
- Kalkulator klinis menyimpan riwayat hanya di state sesi browser. Cockcroft–Gault ditampilkan sebagai perkiraan bersihan kreatinin; kategori G1–G5 hanya rentang pembanding dan bukan diagnosis penyakit ginjal kronis.
- Alat Bantu Klinis menyediakan reset dan salin hasil di tiap kalkulator tambahan. Plan B WHO menggunakan perkiraan 75 mL/kg selama 4 jam; Plan C mengarahkan pengguna ke protokol fasilitas karena pilihan cairan dan laju memerlukan evaluasi klinis. NEWS2 hanya menghitung Skala SpO₂ 1; Skala 2 tidak disimulasikan karena perlu indikasi klinisi. eGFR CKD-EPI 2021 dibatasi untuk dewasa ≥18 tahun dan memerlukan kreatinin terstandar. Rumus Parkland klasik ditampilkan sebagai estimasi yang harus dititrasi menurut protokol.
- Kurva z-score WHO untuk anak belum tersedia karena modul belum memuat tabel LMS WHO resmi. GCS pediatrik dan koreksi demam pada IWL juga belum dihitung. Jangan gunakan angka hasil untuk menentukan terapi tanpa verifikasi klinis.
- Rujukan perhitungan: [WHO IMCI Chart Booklet](https://www.who.int/docs/default-source/mca-documents/imci-chart-booklet.pdf), [RCP NEWS2](https://www.rcp.ac.uk/resources/national-early-warning-score-news-2/), [NIDDK CKD-EPI eGFR equations](https://www.niddk.nih.gov/research-funding/research-programs/kidney-clinical-research-epidemiology/laboratory/glomerular-filtration-rate-equations/adults), dan [Glasgow Coma Scale](https://www.glasgowcomascale.org/what-is-gcs/).
- Pemindai dokumen menyimpan gambar sementara di memori browser. Dukungan HEIC bergantung pada decoder gambar browser/perangkat. Ekspor, koreksi perspektif, dan filter tidak membutuhkan API.

### Batas pemrosesan dan ketergantungan

- Koleksi Game Web menampilkan 242 game dan alat dari [katalog sematan LifeSim](https://lifesim.com/id/embed-games), diperiksa 11 Desember 2026, serta 10 judul dari [profil Putu (Cruxx)](https://putuw.itch.io/) dengan kredit sesuai halaman game. Tujuh judul Putu dapat dimainkan di browser. Tiga judul khusus Windows atau Android memiliki widget unduhan resmi itch.io. Saat judul dipilih, browser memuat iframe penyedia di halaman Permainan. Sematan membutuhkan internet. Tombol **Muat ulang** memuat ulang sematan yang sedang dibuka. Favorit disimpan lokal di `fwt_embed_game_favorites`.
- Di Render, dokumen `/web-arcade` mengizinkan iframe langsung dari `https://lifesim.com/embed/`, `https://itch.io/embed-upload/`, dan `https://itch.io/embed/` melalui CSP. Tab Game Lokal, Multiplayer, dan Game Web memakai dokumen permainan yang sama saat online. Kembali ke dashboard memuat app shell dengan kebijakan isolasi yang diperlukan alat WASM. Game Godot dengan utas, termasuk Pawker, EscapeRun!, dan Tales of The Dying Forest, memakai variasi `/web-arcade?godot=...` dengan isolasi lintas origin dan delegasi terbatas ke pemutar itch.io serta frame game `html.itch.zone` untuk `SharedArrayBuffer`.
- Clipboard dan Mini Games Multiplayer memerlukan koneksi ke server aplikasi. Relay menampung maksimal 100 room dan 8 anggota per room di RAM. Room kedaluwarsa setelah 10 menit (Clipboard) atau 30 menit (Mini Games) tanpa aktivitas, serta hilang saat restart atau deploy. Ukuran JSON maksimum 512 KiB per pesan dan pembuatan room dibatasi 30 kali per menit per IP.
- Clipboard memerlukan HTTPS atau localhost agar Web Crypto dan Clipboard API tersedia. Jika baca clipboard otomatis diblokir, tempel teks secara manual. Gambar dikompres di browser ke JPEG dengan sisi maksimum 1280 px dan ukuran di bawah 350 KB. Riwayat menyimpan maksimal 15 item di tab. Siapa pun yang memegang undangan lengkap dapat bergabung dan menutup sesi. PIN dipakai untuk menemukan room dan kunci undangan dipakai untuk membukanya.
- Kapal Perang dan Susun 4 dimainkan bergiliran oleh dua peserta, sementara anggota lain bisa menonton ronde. Permainan lain mendukung hingga delapan peserta. Kanvas menampung maksimal 600 tanda dan menghasilkan kartu pos PNG di browser.
- Untuk melindungi memori tab, beberapa modul membatasi jumlah/ukuran file dan jumlah baris/dokumen per batch; batas yang tepat ditampilkan pada pesan validasi.
- **PaddleOCR** menjadi pilihan awal untuk Ekstrak teks dari PDF dan Ambil teks dari gambar. Model Latin PP-OCRv5 untuk teks cetak diunduh dari aplikasi saat pertama dipakai (sekitar 47 MiB sebelum kompresi, termasuk worker dan WASM). File diproses di browser, tiap halaman PDF secara berurutan, atau hingga 10 gambar per batch. Kecepatan dan kapasitas bergantung pada perangkat. Jika gagal, pengguna dapat beralih manual ke OCR.space. Uji dengan `npm run build && npm run test:ocr:browser` menggunakan Chromium Playwright.
- Mode cloud OCR.space pada kedua alat memerlukan `OCR_SPACE_API_KEY` di environment server. File dikirim ke server lalu diteruskan ke OCR.space; jangan gunakan untuk dokumen rahasia jika tidak menyetujui pemrosesan pihak ketiga. Server membatasi file hingga 1 MB dan 10 permintaan per menit per IP pada tiap instance (best effort, bukan kuota global). Paket gratis OCR.space membatasi PDF hingga 3 halaman dan Engine 3 hingga 1.000 konversi per bulan. Lihat [dokumentasi OCR.space](https://ocr.space/ocrapi).
- Pemindai bon Bagi Tagihan memerlukan `OCR_SPACE_API_KEY` dan `GEMINI_API_KEY` di server. Setelah pengguna menyetujui, foto sampai 4 MB dicoba lewat OCR.space (gambar besar dikompres di browser ke batas 1 MB); teks OCR saja dikirim ke Gemini untuk dipilah jadi item, pajak/PPN, layanan, tip, diskon, subtotal, dan total. Jika OCR tidak tersedia atau tidak menemukan teks, aplikasi mencoba Gemini dengan foto/PDF langsung lalu pencocokan teks lokal sebagai cadangan. Hasil selalu bisa diperiksa dan diedit sebelum dibagi. Batas pemakaian Gemini gratis bergantung pada kuota akun/model; konten tingkat gratis dapat dipakai Google untuk peningkatan layanan, jadi jangan unggah bon berisi data pembayaran atau informasi pribadi. Batas Gemini: 5 permintaan per menit per IP per instance. Lihat [dokumentasi pemahaman gambar Gemini](https://ai.google.dev/gemini-api/docs/image-understanding), [structured output](https://ai.google.dev/gemini-api/docs/structured-output), dan [ketentuan tingkat gratis](https://ai.google.dev/gemini-api/docs/pricing).
- Mode bawaan penghapus latar berjalan lokal tanpa kredit API. BiRefNet Lite 512 melalui Transformers.js membuat mask pada 512 × 512, lalu aplikasi memulihkan alpha pada resolusi asli dan merapikan tepi. Mode CPU aktif secara bawaan. Untuk pemakaian offline, proses satu gambar saat online dan pertahankan cache situs di browser yang sama. Model CPU sekitar 192 MB. Mode GPU opsional memakai model sekitar 98 MB dan kembali ke CPU jika tidak kompatibel. Browser dapat menghapus cache ketika ruang penyimpanan menipis. Foto tetap di perangkat. Mode Cloud withoutBG memakai 1 kredit per gambar yang berhasil dan mengirim gambar ke layanan; maksimum 20 MB per gambar dan 10 gambar per menit.
- Crop PDF mengubah batas tampilan (`CropBox`); konten di luar batas crop tidak dihapus permanen dan mungkin masih bisa dipulihkan.
- Output background removal disediakan sebagai file PNG terpisah. Untuk batch, unduh tiap gambar dari tautan hasil agar browser tidak memblokir unduhan otomatis bertubi-tubi.
- Semua alat berat dijalankan di Web Worker bila didukung. Batas memori dan codec browser/perangkat tetap berlaku; error proses ditampilkan di UI dan tidak dianggap berhasil.
- Paket Excel menggunakan API SheetJS Community Edition melalui distribusi kompatibel `@e965/xlsx` 0.20.3 (Apache-2.0) untuk menghindari versi `xlsx` npm lama yang tidak memiliki rilis perbaikan keamanan.
- Pengguna menyetujui dependensi copyleft: `@ffmpeg/core` (GPL-2.0-or-later). Distribusi publik perlu mematuhi lisensi sumbernya.

---

## 📁 Struktur Direktori Proyek

```
Myworkingtools/
├── index.html                           # Entry HTML dengan metadata PWA
├── server/gemini-receipt.mjs             # Analisis struk multimodal dengan hasil JSON terstruktur
├── package.json                         # Dependensi PDF, Office, media, OCR, dan WASM
├── tsconfig.json                        # Konfigurasi TypeScript ES2022
├── vite.config.ts                       # Konfigurasi Vite, PWA, & manual chunk splitting
├── README.md                            # Dokumentasi lengkap arsitektur
├── public/
│   └── favicon.svg                      # Favicon aplikasi
└── src/
    ├── App.tsx                          # Router state dashboard & navigasi alat
    ├── index.css                        # Styling Tailwind CSS v4
    ├── main.tsx                         # Entry React DOM
    ├── vite-env.d.ts                    # Tipe lingkungan Vite
    ├── types/
    │   └── index.ts                     # Definisi interface & data model lengkap
    ├── utils/
    │   ├── natural-sort.ts              # Natural sorting & formater durasi/bytes
    │   └── pdfjs-config.ts              # Inisialisasi Mozilla PDF.js & canvas renderer
    ├── workers/
    │   ├── merge.worker.ts              # Engine Chunked Tree-Merging (15.000+ hal)
    │   ├── split.worker.ts              # Engine pemisah halaman & generator ZIP
    │   ├── crop.worker.ts               # Crop area PDF
    │   ├── image-converter.worker.ts    # Engine Images <-> PDF & kompresor ZIP
    │   ├── watermark.worker.ts          # Engine Watermark, stempel, rotasi, & nomor halaman
    │   ├── table-merge.worker.ts        # Merge/deduplikasi CSV dan Excel
    │   ├── image-optimizer.worker.ts    # Kompres gambar, resize, watermark, ZIP
    │   ├── code-pdf.worker.ts           # Rasterisasi kode dan layout PDF A4
    │   ├── mail-merge.worker.ts         # Render template DOCX dan paket ZIP
    │   ├── media.worker.ts              # FFmpeg WebAssembly untuk media
    │   ├── background-removal.worker.ts # Mask AI lokal dan perapian tepi terpandu
    │   └── office/
    │       └── table-data.ts            # Parser dan sanitasi tabel bersama
    └── components/
        ├── layout/
        │   ├── Navbar.tsx               # Header navigasi, badge privasi & PWA status
        │   └── Footer.tsx               # Catatan arsitektur & jaminan privasi
        ├── common/
        │   ├── DropZone.tsx             # Area drop multi-file & folder rekursif
        │   ├── ProgressBar.tsx          # Telemetri live: stopwatch, speed, ETA, & batal
        │   └── ResultCard.tsx           # Panel hasil, laporan waktu/efisiensi, & unduh
        └── tools/
            ├── ToolDashboard.tsx        # Katalog alat dan kategori
            ├── MergeTool.tsx            # Super Merge PDF
            ├── SplitTool.tsx            # Batch Split PDF
            ├── OrganizeTool.tsx         # Drag-and-drop pages, zoom preview, rotate & delete
            ├── CropTool.tsx             # Pratinjau dan crop area PDF
            ├── SignStampTool.tsx        # Sign & Stamp PDF
            ├── CompressTool.tsx         # Batch Compress PDF
            ├── ImagePdfTool.tsx         # PDF <-> Images Bulk Converter
            ├── WatermarkTool.tsx        # Watermark & Nomor Halaman
            ├── ProtectTool.tsx          # Protect & Redact PDF
            ├── OcrTool.tsx              # PaddleOCR lokal atau OCR.space melalui API server
            ├── DocumentConverterTool.tsx # Konversi dokumen lokal atau CloudConvert
            ├── OfficeSuiteTool.tsx       # Workspace dokumen, spreadsheet, presentasi
            ├── office/ResearchStudioTool.tsx # Riset multi-sumber dengan AI backend
            ├── FinancialAssistant.tsx    # Analisis keuangan via Gemini backend
            ├── ClinicalCalculatorTool.tsx # Menu kategori kesehatan dan kalkulator klinis
            ├── ClinicalCalculatorSuite.tsx # Kalkulator klinis tambahan per kategori
            ├── MenstrualTrackerTool.tsx  # Pelacak siklus lokal dan iCalendar
            ├── FinanceTool.tsx          # Keuangan personal/usaha, analisis, jurnal, dan laporan PDF
            ├── DocumentScannerTool.tsx   # Scan, crop perspektif, filter, PDF/ZIP
            ├── engineering/              # Engineering Suite dan kalkulator khusus
            │   ├── EngineeringSuiteTool.tsx
            │   ├── HydraulicCalculatorTool.tsx
            │   └── EngineeringWorkbookTool.tsx
            └── office/                  # Alat Office/media yang lazy-loaded
                ├── SpreadsheetTool.tsx
                ├── ImageOptimizerTool.tsx
                ├── CodeGeneratorTool.tsx
                ├── MailMergeTool.tsx
                ├── MediaTool.tsx
                ├── AIStudioTool.tsx
                ├── OfficeToolFrame.tsx
                └── useOfficeWorker.ts
```

---

## 🚀 Cara Menjalankan Secara Lokal

```bash
# 1. Ambil kode sumber
git clone https://github.com/fatihtsaqifrp/Myworkingtools.git
cd Myworkingtools

# 2. Pasang dependensi
npm install

# 3. Salin .env.example ke .env dan isi key di perangkat ini
cp -n .env.example .env
# Muat nilainya ke terminal, lalu jalankan backend API
set -a
. ./.env
set +a
npm start

# 4. Jalankan Vite di terminal kedua (proxy /api ke backend port 10000)
npm run dev
# Buka http://localhost:5173

# 5. Tes build produksi
npm run build
# Untuk API lokal gunakan npm start setelah build; npm run preview hanya menyajikan frontend.
```

---

## 🌐 Deploy ke Render

Blueprint `render.yaml` membuat satu Docker web service. Service utama menjalankan aplikasi dan Chromium headless untuk otomasi iLogbook. Aplikasi tidak memerlukan database untuk data pengguna; data situs tetap tersimpan di browser.

Tema global berganti otomatis mengikuti tanggal zona waktu Asia/Jakarta. Tema **Awal Puasa Ramadan** aktif pada rentang H-2 hingga H+2 (1 Ramadan 1448 H diperkirakan 8 Februari 2027; jadwal Ramadan berikutnya dihitung dari kalender Umm al-Qura). Bank quote hero dipilih acak menurut tema, tersedia dalam Bahasa Indonesia dan Inggris, dan dapat diacak ulang. Pilihan ID/EN tersimpan di browser; katalog kategori dan seluruh nama/deskripsi alat, pencarian, navigasi utama, pengaturan tema, serta komponen unggah/progres/hasil tersedia dalam kedua bahasa. Tema hari besar lain aktif dari H-2 hingga H+1. Jika rentang dua hari besar bertumpang tindih, tema mengikuti perayaan yang tanggalnya paling dekat; jika jaraknya sama, tema perayaan yang akan datang dipilih. Edisi Natal 2026 tetap aktif 1–28 Desember dan edisi Tahun Baru 2027 tetap menyambung sampai 10 Januari; tema perayaan spesifik mendapat prioritas di dalam rentang itu. Jadwal dihitung dari tanggal, bukan file penyimpanan Render, sehingga mengikuti pergantian tanggal tanpa deploy. Pengaturan manual admin dapat menimpa tema sampai jadwal berpindah tema.

Backup hanya dilakukan secara manual melalui alat **Backup lokal**. Alat ini mengunduh satu file JSON ke perangkat pengguna, yang dapat disimpan di laptop atau media penyimpanan lain. Tidak ada sinkronisasi otomatis atau pengiriman file backup ke server. File mencakup data keuangan beserta bon, dokumen Office, notebook riset berupa teks hasil ekstraksi, catatan pelacak siklus dan hubungan, serta hasil dan pengaturan pemeriksa kemiripan. Cache, API key, link pendek sementara yang hanya tersimpan di server, dan file asli yang tidak disimpan aplikasi tidak dicadangkan. Ukuran file backup dibatasi 100 MB. Pemulihan mengganti data aplikasi yang dicakup di browser ini lalu memuat ulang halaman. Unduh backup berkala, terutama sebelum menghapus data situs atau berpindah perangkat.

Layanan web ini dapat dipilih pada plan gratis untuk uji coba. Render Free menyediakan 512 MB RAM dan 0,1 CPU, tidur setelah 15 menit tanpa request, dapat restart, dan filesystem-nya sementara. Chromium mungkin kehabisan memori; sesi logbook dan file di RAM hilang saat restart. Biarkan halaman otomasi terbuka selama proses.

1. Push repository ke GitHub dan buat/sinkronkan Blueprint Render dari repository tersebut.
2. Isi environment server sesuai fitur yang diaktifkan. Enam lane Gemini (`GEMINI_API_KEY`, `GEMINI_RESEARCH_API_KEY`, `GEMINI_SIMILARITY_API_KEY`, `GEMINI_TOOLS_API_KEY`, `GEMINI_MEDIA_API_KEY`, dan `GEMINI_FALLBACK_API_KEY`) dijelaskan pada [panduan deployment](docs/DEPLOYMENT.md); key fallback hanya dipakai otomatis saat lane utama kosong atau kehabisan kuota. Untuk kuota lebih terpisah, buat tiap key dari proyek Google yang berbeda.
3. Render membangun satu Docker image berisi aplikasi, Playwright, dan Chromium. Health check tersedia di `/api/health`.

Mode lokal background removal tidak memakai key atau kredit. Untuk mode Cloud, isi `WITHOUTBG_API_KEY` di environment variables Render. Mode cloud OCR.space memerlukan `OCR_SPACE_API_KEY`; alur bon OCR → Gemini dan analisis hubungan memakai lane `receipt` (`GEMINI_API_KEY`). AI Research Studio dan AI Keuangan memakai lane `research` (`GEMINI_RESEARCH_API_KEY`). Pemeriksa kemiripan memakai lane `similarity` (`GEMINI_SIMILARITY_API_KEY`). Lane `tools` dan `media` disediakan untuk fitur AI berikutnya. Lane `fallback` dipakai otomatis saat key lane lain belum diatur atau menerima 429/503; fitur tidak saling meminjam key. Model default mengikuti model yang dipakai modul lama; `GEMINI_MODEL` dapat mengganti default global dan `GEMINI_MODEL_<LANE>` dapat mengganti satu lane. Key hanya disimpan di environment server, tidak di browser atau repo.
# Myworkingtools

## Lisensi

© 2026 Fatih Tsaqif · [MIT License](LICENSE)

Kode asli dan dokumentasi fatihworkingtools boleh digunakan, dimodifikasi, dan didistribusikan untuk keperluan pribadi maupun komersial. Sertakan pemberitahuan hak cipta dan izin MIT pada semua salinan atau bagian substansial dari perangkat lunak.

Lihat [lisensi komponen pihak ketiga](THIRD_PARTY.md) untuk FFmpeg, Noto Sans, dan dependensi lainnya.
