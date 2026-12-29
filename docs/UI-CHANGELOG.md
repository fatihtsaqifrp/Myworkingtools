# UI Change Log

## 2026-12-29 — Ruang kerja, penghapus latar, dan analisis keuangan

- Panduan di sebelah tombol kembali menampilkan fungsi alat dan tautan ke bagian yang tersedia. Pada layar kecil, menu Engineering dapat dibuka melalui Ganti alat.
- Area pemilihan file memakai ilustrasi dokumen dan tombol file serta folder. Modul PDF menjelaskan langkah dan hasil sebelum pengguna memilih file.
- Hapus latar foto memakai CPU secara bawaan. Preset rambut mempertahankan transparansi model, sedangkan penggeser membersihkan tepi. Gunakan CPU sekali saat online sebelum mencoba offline.
- Analisis memisahkan arus aktual dan proyeksi. Pilih batang dengan klik atau keyboard untuk melihat nominal. Proyeksi harian memakai hingga empat pekan, bulanan hingga enam bulan. Tombol Simpan proyeksi menyimpan salinan di profil dan buku aktif untuk dibandingkan dengan realisasi.

## Perubahan sebelumnya

| Alat | Perubahan | Alasan UX |
|---|---|---|
| Pengaturan tema global | Saat server tidak memiliki `THEME_ADMIN_KEY`, UI menampilkan pesan setup dalam bahasa ID/EN; perubahan tema ditolak server dengan 503. | Menjelaskan langkah admin berikutnya dan mencegah penggunaan password publik yang sudah tertanam sebagai default. Tidak ada perubahan gaya atau layout. |
| Sensor PDF | Halaman yang disensor kini diratakan sebelum diekspor; UI menjelaskan bahwa teks pada halaman tersebut tidak lagi bisa dicari/disalin. | Menghapus isi asli yang sebelumnya masih bisa dipulihkan dari balik kotak hitam. Tidak ada perubahan gaya atau layout. |
## 2026-12-06 — Persetujuan pengiriman data OCR dan AI Research

- **OCR PDF/gambar:** menambahkan checkbox persetujuan sebelum file dikirim ke OCR.space; tombol OCR tetap nonaktif sampai disetujui. Persetujuan direset saat file diganti. Alasan: pengguna harus melihat tujuan pengiriman dan menyetujui secara eksplisit.
- **AI Research Studio:** menambahkan peringatan data sensitif dan checkbox persetujuan sebelum sumber pilihan dikirim ke Gemini. Semua tombol permintaan AI tertahan sebelum persetujuan. Alasan: sumber bisa memuat data rahasia; persetujuan perlu jelas dan berlaku untuk seluruh mode analisis.
- Tampilan memakai input dan pola kelas Tailwind yang sudah tersedia; tidak ada perubahan token, gaya bersama, atau file stylesheet. Screenshot Research Studio dibandingkan pada desktop/mobile dan terang/gelap: tinggi bertambah karena peringatan dan checkbox baru, jadi diff piksel yang timbul berasal dari kontrol/copy alur yang memang ditambahkan. OCR layar awal tanpa file tetap tidak tersentuh; screenshot setelah memilih file menunjukkan checkbox baru sesuai perubahan ini.

## 2026-12-06 — Langkah dan contoh Super Merge PDF

- Menjelaskan alur 1–2–3 dan menambah tombol **Coba dengan contoh / Try an example**. Tombol membuat dua PDF sintetis di browser agar pengguna dapat langsung melihat cara penggabungan.
- Smoke build produksi memastikan contoh menghasilkan PDF dua halaman yang dapat dibuka ulang; fixture normal lulus dua kali dengan 26 halaman. Copy diuji dalam ID dan EN.
- Screenshot baseline dibandingkan pada desktop/mobile dan terang/gelap. Diff muncul dari panduan dan tombol baru serta pergeseran konten di bawahnya; tipografi, warna, spacing kelas yang sudah ada, ikon, komponen bersama, dan stylesheet tidak diubah.

## 2026-12-06 — Langkah dan contoh Batch Split PDF

- Menjelaskan alur 1–2–3 dalam ID/EN dan menyediakan PDF contoh enam halaman dengan rentang contoh 2–4 yang sudah terpilih.
- Smoke produksi memastikan ZIP berisi PDF tiga halaman yang dapat dibuka ulang; fixture normal diuji dua kali. Copy dan tombol diuji pada kedua bahasa.
- Screenshot desktop/mobile dan terang/gelap dibandingkan. Diff berasal dari teks dan tombol baru serta pergeseran konten; tidak ada gaya, token, file stylesheet, atau komponen bersama yang diubah.

## 2026-12-06 — Langkah dan contoh Crop PDF

- Menjelaskan alur 1–2–3 dalam ID/EN. Contoh lokal membuat PDF satu halaman dengan margin 10% yang terlihat di pratinjau.
- Build produksi menghasilkan PDF yang dapat dibuka ulang dengan CropBox lebih kecil; fixture 25 halaman lulus dua kali. Salinan langkah dan tombol contoh diperiksa dalam ID/EN.
- Screenshot empat varian dibandingkan. Perbedaan datang dari panduan/tombol dan konten yang bergeser karena teks lebih panjang, termasuk pada 360px. Tidak ada stylesheet, token, gaya bersama atau layout grid yang diubah.

## 2026-12-06 — Langkah dan contoh Atur & Gabungkan Halaman PDF

- Menjelaskan alur 1–2–3 dan menyediakan PDF contoh empat halaman; pengguna dapat mencoba putar, hapus, dan susun halaman tanpa memilih file sendiri. Copy baru mendukung ID/EN.
- Build produksi menghasilkan tiga halaman setelah satu halaman dihapus dan rotasi halaman kedua tetap ada. Fixture normal diuji dua kali dan dibuka ulang.
- Screenshot empat varian dibandingkan. Diff berasal dari instruksi/tombol baru dan konten yang bergeser; gaya visual/stylesheet tidak diubah.

## 2026-12-06 — Langkah dan contoh Batch Compress PDF

- Menambahkan langkah 1–2–3 ID/EN dan contoh scan sintetis. Menjelaskan sebelum proses bahwa PDF diratakan menjadi gambar sehingga teks hasil tak dapat dipilih atau dicari.
- Production smoke memproses contoh dan fixture dua kali serta membuka ulang PDF. Mutu visual dan rasio ukuran belum diukur, jadi janji penghematan bawaan masih perlu diverifikasi.
- Screenshot desktop/mobile dan terang/gelap dibandingkan. Perbedaan hanya dari teks/tombol baru dan pergeseran konten; gaya dan stylesheet dikunci tetap.

## 2026-12-06 — Langkah dan contoh Sign & Stamp PDF

- Menjelaskan langkah 1–2–3 dalam ID/EN dan membuat tombol contoh yang memuat PDF lokal satu halaman serta memilih mode stempel teks.
- Production smoke mengunduh dan membuka ulang PDF contoh; fixture 25 halaman lulus dua kali. Screenshot empat varian dibandingkan; diff berasal dari copy/tombol dan konten bawah yang bergeser. Tidak ada gaya atau stylesheet diubah.

## 2026-12-06 — Langkah dan contoh Watermark PDF

- Menambahkan langkah 1–2–3 ID/EN dan PDF contoh dua halaman dengan watermark contoh serta penomoran aktif. Pengguna dapat memeriksa pratinjau sebelum menyimpan.
- Build produksi mengeluarkan PDF dua halaman; fixture 25 halaman lulus dua kali. Screenshot empat varian dibandingkan; diff berasal dari copy/tombol dan konten yang bergeser.

## 2026-12-06 — Panduan dan contoh Gambar ↔ PDF

- Menambahkan instruksi ID/EN yang menjelaskan dua tab. Setiap arah memiliki contoh lokal: gambar PNG sintetis untuk gambar→PDF dan PDF dua halaman untuk PDF→ZIP.
- Build produksi memastikan contoh menghasilkan PDF satu halaman dan ZIP dengan dua gambar; kedua alur fixture lulus dua kali. Screenshot baseline desktop/mobile dan terang/gelap dibandingkan; perubahan berasal dari copy dan tombol contoh, tanpa mengubah gaya.

## 2026-12-06 — Panduan Sensor PDF dan contoh Optimizer Gambar

- Protect PDF kini menjelaskan dalam ID/EN bahwa hanya halaman pertama yang disensor, halaman lain tetap utuh, dan halaman sensor diratakan sehingga teksnya tidak dapat dicari. Tombol contoh berisi teks sintetis untuk dites; seluruh proses tetap lokal di browser.
- Optimizer Gambar mendapat instruksi ID/EN dan contoh PNG yang dibuat di browser. Smoke produksi memproses contoh serta PNG/JPG/WebP dua kali dan memeriksa signature berkas. Tes contoh awal menemukan validasi pemilih berkas menghalangi contoh; syarat sekarang mengikuti state gambar yang dipilih.
- Build produksi dan smoke redaksi lulus. Perbandingan screenshot untuk copy/tombol baru belum dilakukan pada empat varian, jadi tetap tercatat sebagai pekerjaan audit.

## 2026-12-06 — Panduan dan contoh Kalkulator Ilmiah

- Menambahkan langkah sederhana dalam ID/EN serta contoh `sin(30) + 2^3` dengan mode DEG. Pengguna memasukkan contoh lalu menekan Hitung.
- Smoke produksi lulus dua kali untuk contoh (hasil 8.5), ekspresi salah, dan reset pada desktop terang dan mobile gelap. Screenshot pascaperubahan empat varian masih perlu dibandingkan; gaya visual tidak diubah.

## 2026-12-06 — Panduan dan contoh Excel & CSV Merger

- Menambahkan petunjuk ID/EN dan dua CSV lokal sintetis dengan satu nama duplikat. Pengguna dapat mencoba baca kolom, deduplikasi, kapitalisasi, lalu menghasilkan XLSX.
- Production smoke membuka ulang XLSX contoh dan memastikan tiga nama unik benar; fixture normal diuji dua kali. Screenshot pascaperubahan belum dibandingkan; tidak ada perubahan gaya.

## 2026-12-06 — Panduan dan contoh QR & Barcode Generator

- Menjelaskan kegunaan QR untuk tautan/teks dan Code 128 untuk nomor barang; menambahkan contoh nilai sintetis dan langkah ID/EN.
- Production smoke membuat PDF contoh dan fixture QR/barcode yang dibuka ulang. Pemindaian oleh perangkat fisik belum diuji; screenshot pascaperubahan belum dibandingkan.

## 2026-12-06 — Panduan dan contoh DOCX Mail Merge

- Menjelaskan bahwa tag Word harus sama dengan nama kolom data serta menambahkan template DOCX dan dua baris CSV sintetis yang dibuat lokal.
- Smoke produksi membuka ZIP contoh dan memeriksa kedua DOCX personalisasi; fixture normal diuji dua kali. Input XLSX, batas, dan skenario tag tidak cocok masih terbuka; screenshot pascaperubahan belum dibandingkan.

## 2026-12-06 — Panduan dan contoh OCR

- Menambahkan langkah ID/EN dan struk sintetis yang dibuat di browser. Persetujuan menyebut file dikirim ke OCR.space dan hanya boleh dikirim jika aman untuk dibagikan.
- Production smoke dengan key sintetis dan OCR.space mock memeriksa consent wajib serta respons untuk contoh PNG dan fixture PDF. Provider nyata, error/batas, dan screenshot pascaperubahan belum diuji.

## 2026-12-06 — Panduan dan contoh AI Research Studio

- Menambahkan langkah untuk enam mode serta contoh catatan belajar sintetis lokal. Sumber contoh disimpan di notebook perangkat; permintaan AI tetap memerlukan persetujuan eksplisit dan memperingatkan agar data rahasia tidak dikirim.
- Production mock membuktikan sumber contoh tidak memicu request; rangkuman membuat job dan hasil tampil setelah consent. Lima mode AI lainnya dan screenshot setelah perubahan masih perlu diuji.

## 2026-12-06 — Perbandingan screenshot batch panduan P1

- Mengambil ulang 32 screenshot production untuk Protect, Image Optimizer, Calculator, Spreadsheet Merger, QR/Barcode, Mail Merge, OCR, dan AI Research Studio: desktop/mobile serta terang/gelap. Artefak berada di `test-artifacts/audit/p1-guides-latest/` dan di-ignore Git.
- Dibanding baseline `test-artifacts/baseline-ui/`, perubahan yang tampak berasal dari panduan, contoh, persetujuan OCR, dan pergeseran konten. Tinggi halaman bertambah pada mobile untuk beberapa alat karena instruksi baru; elemen formulir, tombol proses, dan navigasi tetap tampak pada layar. Tidak ada stylesheet, token, atau komponen gaya diubah.

## 2026-12-06 — Consent upload lintas layanan

- Menambahkan persetujuan eksplisit sebelum mengirim gambar ke OCR.space massal atau withoutBG, dan sebelum Konversi Dokumen mengirim file ke CloudConvert/OCR. Pilihan/berkas baru menghapus persetujuan lama.
- Production mock membuktikan ketiga layanan dan jalur OCR converter tidak menerima request sebelum consent lalu berhasil sesudahnya. Screenshot empat varian untuk perubahan consent ini belum diambil.

## 2026-12-06 — Consent Gemini untuk konten keuangan dan dokumen

- AI analisis/forecast keuangan meminta persetujuan sebelum mengirim ringkasan transaksi/kategori; perubahan data menghapus persetujuan sebelumnya.
- Pemeriksa kemiripan kini menunggu persetujuan sebelum pencarian web, parafrase, atau pencarian otomatis. Persetujuan direset ketika teks editor berubah. Ini mencegah mode otomatis mengunggah teks tanpa izin baru.
- Build produksi berhasil. Smoke UI untuk memastikan tidak ada request Gemini sebelum consent di ketiga alat ini belum dijalankan; screenshot pascaperubahan juga masih terbuka.
# 2026-12-06 — Panduan Audio & Video

- Menambahkan panduan ID/EN untuk memilih file hingga 250 MB, memilih kompres/potong/ekstrak MP3, mengunduh hasil, serta menjelaskan pemrosesan lokal dan kebutuhan memori.
- Production smoke berhasil mengekspor fixture WebM audio ke MP3 dan memotong fixture WebM video menjadi MP4 setelah perbaikan pemuatan worker FFmpeg. Screenshot empat varian dan uji kompresi/batas/cancel masih terbuka.
- Tidak ada stylesheet, token desain, atau tata letak yang diubah.

# 2026-12-06 — Impor transaksi CSV keuangan

- Menambahkan tab menu **Impor CSV** yang terpisah dan mudah ditemukan untuk buku personal dan perusahaan. File diproses lokal; pratinjau memisahkan baris valid dan bermasalah, transaksi duplikat dilewati, dan hanya pemasukan/pengeluaran yang diimpor.
- Menyediakan template CSV, batas 5 MB/500 baris, pengaitan ke rekening kas/bank yang ada, dan tombol konfirmasi sebelum data ditulis ke IndexedDB.
- Tidak mengubah stylesheet, token desain, atau layout bersama.

# 2026-12-08 — Pembuat Password

- Menambahkan alat mandiri di kategori Lainnya dengan panjang 4–128, pemilihan huruf/angka/simbol, opsi hindari karakter serupa, salin, dan unduh teks.
- Password dibuat hanya setelah klik, memakai `crypto.getRandomValues`; aplikasi tidak memakai API, storage, atau logging untuk password. UI memperingatkan file teks unduhan tidak dienkripsi.
- Mengikuti kelas Tailwind dan pola tombol/form yang telah ada. Tidak mengubah stylesheet, token, tema, atau komponen bersama.

# 2026-12-08 — Kalkulator Usia

- Menambahkan alat lokal untuk menghitung usia tahun/bulan/hari, total hari, dan ulang tahun berikutnya; pengguna dapat memasukkan tanggal acuan historis.
- Menyediakan contoh, validasi tanggal lahir di masa depan, salin, unduh TXT, dan reset dalam ID/EN. Tahun kabisat menggunakan 28 Februari sebagai ulang tahun di tahun nonkabisat.
- Menggunakan kelas dan pola UI yang sudah ada; tidak mengubah stylesheet, token, tema, atau komponen bersama.

# 2026-12-08 — Terbilang

- Menambahkan kartu Terbilang pada kategori Lainnya dan layar alat baru dengan komponen/pola yang sudah tersedia.
- Tidak mengubah stylesheet, token desain, atau komponen bersama.

# 2026-12-08 — Terbilang dan Utilitas Pengembang

- Menambahkan dua kartu alat di dashboard: Terbilang pada Lainnya dan Timestamp/UUID/Cron pada Engineering.
- Layar baru memakai komponen dan kelas Tailwind yang telah dipakai produk; tidak mengubah stylesheet, tema, atau token bersama.

# 2026-12-08 — Jam Dunia & Zona Waktu

- Menambahkan kartu Jam Dunia & Zona Waktu di Lainnya dan layar baru untuk membandingkan kota, menambah zona IANA, dan mengubah waktu rapat.
- Layar baru memakai kelas Tailwind dan komponen kontrol yang sudah ada; tidak mengubah CSS/token/tema bersama.

# 2026-12-08 — To-do & Habit Tracker

- Menambahkan kartu baru di Lainnya dan layar lokal untuk tugas, kebiasaan harian, streak, serta ekspor.
- Registri backup lokal mengizinkan hanya kunci `fwt.todo-habits.v1` setelah memvalidasi skema.
- Tidak mengubah CSS/token/tema atau komponen dashboard bersama.

# 2026-12-08 — Catatan Cepat

- Menambahkan kartu di Lainnya dan layar baru untuk catatan lokal, pencarian, tag, sematan, pratinjau Markdown, dan ekspor MD/TXT.
- Pratinjau mengabaikan HTML mentah; link mengikuti pembatasan URL aman `react-markdown`.
- Kunci `fwt.quick-notes.v1` ditambahkan ke backup lokal dengan validasi skema. Tidak ada perubahan CSS/token/tema bersama.

# 2026-12-08 — Timer & Stopwatch

- Menambahkan kartu di Lainnya dan layar timer/stopwatch dengan tombol jeda, lanjutkan, reset, bunyi lokal, serta izin notifikasi browser opsional.
- Hitungan berdasarkan timestamp; pembaruan tampilan berkala tidak menjadi sumber waktu.
- Tidak mengubah CSS/token/tema bersama.

# 2026-12-08 — Kalkulator Tanggal & Hari Kerja

- Menambahkan kartu di Lainnya dan layar kalkulator selisih/hari kerja dengan akhir pekan serta hari libur kustom.
- Peringatan ditampilkan untuk tahun yang belum memiliki daftar hari libur terverifikasi; tidak ada tanggal perkiraan yang dimuat.
- Tidak mengubah CSS/token/tema bersama.
# 2026-12-08 — Dashboard discovery

- Tambah satu baris petunjuk pintasan dan kontrol profesi di bawah hero dashboard. Bagian saran profesi/favorit/terakhir dipakai baru muncul sesudah pengguna mengaturnya atau membuka alat.
- Kartu alat di daftar kategori sekarang memiliki tombol bintang; tombol buka kartu tetap menjalankan alat. Di perangkat sentuh, kolom pencarian membuka command palette; keyboard Ctrl/Cmd+K membuka palette di semua ukuran.
- Screenshot dashboard bersih ID terang 360 px dibanding baseline. Hero, kategori, kartu, warna, tipografi, dan jarak yang sudah ada tetap sama; penambahan baris membuat kategori turun sedikit. Screenshot detail ada di `test-artifacts/dashboard-discovery-default-mobile.png` dan `test-artifacts/dashboard-discovery-default-desktop.png`.
- Tidak mengubah stylesheet global, konfigurasi Tailwind, tema, atau komponen bersama.

# 2026-12-08 — Pustaka Template Dokumen

- Tambah tombol yang membuka panel template di Docs. Panel tertutup pada awalnya sehingga alur editor tetap sama sampai diminta.
- Memilih template memperlihatkan form placeholder dan editor teks template. Label fitur tersedia dalam ID/EN; template contoh berbahasa Indonesia. Pengguna dapat mengisi contoh, simpan versi lokal, impor/ekspor JSON, membuat dokumen, unduh Markdown, ekspor DOCX lewat tombol editor, atau buka dialog cetak untuk memilih Simpan sebagai PDF.
- Tidak mengubah gaya bersama, warna, font, tema, atau layout alat lain. Uji cetak PDF masih perlu dilakukan manual karena tergantung dialog browser.

# 2026-12-08 — Pengacak Kelompok & kategori Pendidikan

- Tambah kategori Pendidikan memakai pola kartu dan ikon yang sudah ada, plus satu kartu Pengacak Kelompok & Undian. Dibanding screenshot baseline 360 px: hanya kartu kategori baru ditambahkan di akhir; kartu lama, warna, font, dan jaraknya tetap sama. Screenshot di `test-artifacts/education-groups-dashboard-mobile.png`.
- Layar alat memakai pola header, field, kartu hasil, dan tombol yang sudah dipakai. Tidak mengubah stylesheet bersama, warna, font, atau tema.

# 2026-12-08 — Invoice & Kwitansi

- Tambah satu kartu di kategori Keuangan dan layar invoice. UI memakai kartu, field, tombol, badge dan warna yang sudah ada. Draft form otomatis disimpan hanya di localStorage dan PDF dibuat lokal.
- Mode kwitansi menampilkan area tempel meterai fisik yang bukan e-meterai. Tidak mengubah stylesheet global, komponen bersama, atau tema.

# 2026-12-08 — Metadata PDF

- Tambah tab Lihat & Hapus Metadata pada alat Sensor atau buka PDF; alur redaksi dan buka proteksi yang sudah ada tetap tersedia.
- Hasil diperiksa ulang di panel yang sama. Tidak mengubah stylesheet global, komponen bersama, tema, atau kartu dashboard.

# 2026-12-08 — Label navigasi Bahasa Inggris

- Mengganti teks placeholder `[menu]` dengan label `Menu` dan menerjemahkan nama aksesibilitas tombol logo saat bahasa Inggris aktif.
- Nama sumber kutipan di beranda mengikuti bahasa yang dipilih.
- Tidak mengubah layout, warna, tipografi, atau menu kategori dan kartu alat.

# 2026-12-08 — Menu Favorit & kartu subkategori

- Tambah tombol Menu Favorit di dashboard, termasuk jumlah alat dan petunjuk saat daftar masih kosong. Bintang pada kartu mengisi/menghapus daftar ini.
- Kartu subkategori sekarang mengisi kolom grid sepenuhnya dan merentang setinggi baris agar bintang tetap sejajar dengan kartu.
- Memakai kelas dan warna kartu yang sudah ada; tidak mengubah CSS global atau tema.

# 2026-12-08 — Panel Favorit & Terakhir dipakai pada tema musiman

- Kelompokkan panel dalam dua kolom seimbang di desktop dan susun satu kolom di layar kecil.
- Pada tema Natal, gunakan latar frosted krem-hijau, garis kartu hangat, ornamen salju yang sama dengan kartu kategori, serta aksen bintang/jam. Tema lain tetap memakai kartu netral yang ada.

# 2026-12-08 — Catatan harian menstruasi

- Kalender membuka form catatan satu tanggal: perdarahan, gejala, dan catatan pribadi; intensitas harian dibedakan pada kalender. Rentang siklus lama tetap tersedia untuk analisis pola.
- Catatan harian disimpan lokal, masuk backup, dan ikut ekspor/impor `.ics`. Tidak ada perubahan tema atau stylesheet bersama.

# 2026-12-08 — Navigasi dan panduan Engineering

- Tambahkan pencarian pada daftar 13 alat dalam suite Engineering dan pesan jelas saat tidak ada hasil. Daftar tetap bisa digulir di layar kecil.
- Setiap alat kini menjelaskan kegunaan, langkah penggunaan, bentuk hasil, dan catatan asumsi/perkiraan. Perubahan terbatas di halaman suite; kategori dashboard dan gaya bersama tidak diubah.

# 2026-12-08 — Kartu Belajar dan Spin Wheel

- Tambahkan dua kartu alat di kategori Pendidikan. Kartu Belajar punya dek tanya-jawab, mode belajar/kuis dan contoh; Spin Wheel memperlihatkan pilihan pada irisan warna dan hasil setelah animasi.
- Tidak mengubah navigasi kategori atau gaya kartu yang sudah ada. Data kartu belajar tetap lokal dan dapat dicadangkan; daftar roda tidak disimpan.

