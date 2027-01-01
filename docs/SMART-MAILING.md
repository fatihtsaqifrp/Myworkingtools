# Smart Mailing

Buka **Lainnya → Smart Mailing — Cetak Alamat Surat**. Pada **Cetak cepat**, pilih pengirim, centang beberapa penerima, tentukan salinan per penerima, dan pilih template serta kertas. Gunakan pratinjau PDF untuk memeriksa halaman. Mode berpasangan menghasilkan satu kotak penerima dan satu kotak pengirim untuk setiap surat. Catatan pekerjaan membedakan PDF dibuat, pencetakan diminta, dan cetak dikonfirmasi pengguna.

## Billing, kwitansi, dan tanda terima

1. Buka **Billing & tanda terima** dan unggah kertas kerja `.xlsx`. Siapkan kolom **Debitur**, **Nomor Invoice**, dan **Total Invoice** atau **Total tagihan**. Nominal perlu bertipe angka. Pratinjau langsung muncul untuk invoice yang dipilih. Buka **Unduh kertas kerja dari Cost Center**, pilih master UB atau outlet, lalu klik **Unduh template Excel**. Pilihan master UB membuat satu baris untuk setiap outlet yang terhubung. Salin baris outlet untuk invoice tambahan. Pilihan satu outlet menyiapkan 100 baris. Setiap baris memakai kode Odoo atau kode Cost Center dan nama klinik dari master. Isi debitur, nomor invoice, nominal, periode, atau uraian sesuai kebutuhan. Isi **Nama Klinik** di master jika datanya belum tersedia.
2. Pilih **Billing**, **Kwitansi**, atau **Tanda terima**. Buka **Atur layout cetak dan PDF** untuk memilih kertas, orientasi, margin, serta skala dan posisi jenis dokumen yang sedang dipratinjau. Saat mencetak kwitansi, pilih satu atau dua per lembar dan atur jarak atau garis potong.
3. Pilih semua invoice di sheet aktif, semua sheet untuk PDF, invoice pada pratinjau, atau rentang nomor urut seperti `1-3, 7`. **Pratinjau paket PDF** membuka semua halaman untuk pilihan tersebut. Pilih isi dan urutan paket di pengaturan layout. Paket yang hanya berisi kwitansi mengikuti pengaturan jumlah kwitansi per lembar. Untuk paket campuran, **Urut per invoice** memakai satu halaman per dokumen dan **Kelompokkan per jenis dokumen** mendukung dua kwitansi per lembar. Setelah memeriksa halaman, pilih **Cetak / Simpan PDF**, lalu pilih printer atau **Simpan sebagai PDF** di dialog browser. **Unduh ZIP dan Excel** menyediakan DOCX dan kertas kerja bertanggal untuk pilihan pada sheet aktif.

Isi kolom **Uraian Pembayaran** dengan teks bebas untuk bagian **Untuk Pembayaran** di kwitansi. Template Word memakai tag `{Uraian}`. Untuk uraian yang sama pada satu batch, isi **Uraian pembayaran default** di Billing. Uraian dari Excel didahulukan, dan jika kedua isian kosong aplikasi memakai **Pemeriksaan** beserta periode layanan bila tersedia.

**Buku Alamat** menyimpan master pengirim dan penerima. Pilih pengirim sebagai alamat penerbit atau gunakan kolom **Alamat** dan **Telp** pada Excel. Alamat penerima diambil dari Buku Alamat ketika nama atau alias cocok dengan tepat pada satu entri penerima, dengan huruf besar dan tanda baca diabaikan. Kolom **Nama Klinik** mengisi outlet. Teks penerbit, alamat, atau rekening yang diketik langsung pada template Word tetap dicetak sesuai template.

**Buku Alamat → Cost center** menyimpan penerbit, kontak penagihan, rekening, dan termin per unit dalam master yang sama dengan Penerima dan Pengirim. Gunakan **Kelola Buku Alamat** dari Billing untuk membuka kode invoice yang sedang dipratinjau. Kolom **Cost Center** menjadi sumber utama. Jika kosong, aplikasi mengambil kode seperti **KF.0007** dari **Nama Klinik**, lalu memakai nama klinik lengkap bila tidak ada kode. Satu batch bisa memakai penerbit dan penagih yang berbeda untuk tiap invoice. Alamat penerbit dari master cost center didahulukan daripada penerbit umum di Billing.

Untuk mengisi master dari daftar alamat klinik, buka **Buku Alamat → Cost center → Impor cost center dari JSON**. Pilih JSON Buku Alamat Smart Mailing, lalu klik **Terapkan impor cost center**. Entri Pengirim menjadi penerbit untuk kode kliniknya. Jika kode kosong, master memakai nama klinik lengkap sesuai Excel. Alamat yang sudah diimpor dapat dipakai ulang. Cost center yang sudah ada, termasuk rekening, termin, dan penagihnya, tetap dipertahankan.

File impor yang memuat master penagihan UB dapat menautkan outlet yang sudah ada ke satu master. Di **Cost center**, buka master UB untuk mengatur alamat penerbit, kontak piutang, rekening, dan BM yang dipakai saat membuat dokumen. Outlet yang terhubung menampilkan sumber ini dan menyediakan tombol **Edit master UB**. Jika file menyertakan kode Odoo tiap outlet, Billing menerima kode itu di kolom **Cost Center** dan masih bisa mencocokkan kode KF atau nama klinik yang digunakan sebelumnya. Nama klinik pada dokumen tetap mengikuti Excel.

Cari dan pilih cost center untuk membuka formnya. Gunakan **Hapus** untuk menghapus cost center yang dipilih. Jika master UB dihapus, outlet yang terhubung menyimpan salinan pengaturan penagihan efektif dan tautannya ke master dilepas. **Hapus semua** mengosongkan daftar Cost Center, termasuk master UB, setelah dikonfirmasi. Kontak tetap tersimpan di Buku Alamat.

Tanggal jatuh tempo mengikuti Excel. Jika kosong, invoice memakai termin dari master cost center jika diatur. Nominal yang dicetak mengikuti **Total Invoice**. Kolom **Pajak** dapat ditampilkan sebagai informasi tanpa mengubah total dari Excel.

Tanggal awal mengikuti hari di WIB. Salinan Excel mengisi tanggal kosong untuk invoice terpilih dan mempertahankan tanggal yang sudah terisi. Aplikasi membuat kolom **Tanggal Invoice** bila belum ada. Baris dengan invoice ganda atau data tidak lengkap ditampilkan untuk diperiksa. Maksimal 500 invoice dapat dicetak atau diekspor per batch.

Buka **Template, stempel, dan pengaturan lain** untuk menambah DOCX ke koleksi template yang disimpan di browser atau menambahkan gambar stempel dan tanda tangan. Pilih template tersimpan atau bawaan untuk setiap jenis dokumen. Gunakan `{Debitur}`, `{NomorInvoice}`, `{Tanggal}` atau `{TanggalTerbit}`, dan `{Jumlah}` pada template. Letakkan `{@Bubuhan}` pada paragraf tersendiri di badan dokumen. Gunakan `{AlamatPenerbit}`, `{TeleponPenerbit}`, `{AlamatPenerima}`, dan `{TeleponPenerima}` untuk nilai dari master alamat. Tag `{CostCenter}`, `{Penagih}`, `{TeleponPenagih}`, `{EmailPenagih}`, dan `{JatuhTempo}` tersedia untuk billing. Untuk catatan billing, gunakan `{RekeningRingkas}` untuk menampilkan rekening dalam satu baris dan `{TeleponPenagihInternasional}` untuk menulis nomor seluler Indonesia yang dikenali dengan awalan +62. Template bawaan dan tag tambahan tersedia di panel yang sama.

## Seed privat

`REKAPAN ALAMAT.xlsx` tidak dikirim bersama aplikasi publik. Pengelola data yang berwenang dapat menjalankan perintah berikut dengan Node.js 22.18 atau lebih baru.

```bash
node scripts/generate-address-seed.mjs \
  "/lokasi/privat/REKAPAN ALAMAT.xlsx" \
  "/lokasi/privat/smart-mailing-private.seed.json"
```

Skrip menolak output di dalam repo dan membuat file baru dengan izin baca/tulis pemilik. Hash konten workbook menentukan versi seed. Pada workbook awal, parser menemukan dan memproses 960 blok, mengenali 478 duplikat, menyimpan 482 alamat unik, dan melaporkan 4 bagian tanpa penanda untuk ditinjau. Teks sumber, sheet, dan referensi sel disertakan. Workbook dengan header tabular `companyName` dan `address` atau `Nama perusahaan` dan `Alamat` juga dapat diproses.

Bagikan seed melalui saluran internal yang sesuai. Pengguna berwenang membuka **Impor & ekspor**, memilih file JSON, memeriksa laporan, lalu memilih **Terapkan impor** sekali per profil browser. Versi yang sama diabaikan. Identitas dari versi sebelumnya tetap dicatat setelah alamat diubah atau dihapus, sehingga data lama tidak muncul kembali ketika seed baru dimuat.

## Template dan cetak

- Banking Standard menjadi preset awal. Setiap pasangan menempati satu slot, dengan posisi dan ukuran masing-masing elemen dalam mm. Untuk amplop DL, coba preset Envelope Layout pada kertas DL landscape dengan margin 10 mm.
- **Editor template** menyimpan perubahan secara lokal. Gunakan **Jadikan default** untuk menerapkan template baru. Pilih elemen dan buka pengaturan baris dinamis untuk menambah variabel, mengubah urutan, atau mewarisi gaya tipografi.
- Pada PDF, Arial dan keluarga sans-serif sejenis menggunakan Helvetica. Keluarga serif dan monospace tersedia dengan padanan PDF. Jika perlu, Noto Sans regular disematkan sebagai fallback Unicode. Untuk gaya dan cakupan karakter lain, unggah varian TTF/OTF yang mengizinkan penyematan. Pratinjau PDF menunjukkan font aktual.
- PDF menyimpan ukuran fisik dan teks yang dapat dipilih. Pilih **Actual Size / 100%** di driver/penampil PDF. Jika dialog cetak tidak muncul otomatis, pilih **Cetak** dari tab penampil PDF yang terbuka. Kalibrasi printer melalui lembar PDF di **Pengaturan**.
- Untuk duplex, pilih long-edge atau short-edge yang sama pada aplikasi dan printer. Pada duplex manual, uji satu lembar sebelum mencetak sisi depan, memasukkan ulang tumpukan, dan mencetak sisi belakang.
- Di **Editor template**, pilih **Atas Bawah + Logo** untuk membuat template dengan Kepada Yth. di atas Dari. Pilih **Unggah logo (PNG/JPG)** untuk mengisi tempat logo, lalu **Gunakan untuk cetak**. Slot logo boleh dibiarkan kosong.
- **Ekspor template** menyertakan logo dan font yang dipakai dalam JSON hingga 20 MB. Di browser lain, muat file lewat **Editor template → Impor template JSON**. Gunakan **Backup Lokal** untuk memindahkan seluruh workspace. File ekspor, seed, dan backup memuat data privat dalam format yang dapat dibaca.

## Penyimpanan, API dan pengujian

Workspace versi 1 disimpan atomik di `smart-mailing:v1:workspace`. Font dan logo disimpan di IndexedDB. **Backup Lokal** menyertakan workspace, metadata aset, dan binary. Pemrosesan Excel, layout PDF, dan pencetakan berjalan di browser. Aset fitur dan pekerja Smart Mailing dimuat saat digunakan dan dapat dipakai offline setelah masuk cache PWA.

**Cari alamat publik dengan AI** mengirim kueri yang disetujui pengguna melalui endpoint `POST /api/ai/address-search`. Alamat hasil pencarian harus ditinjau sebelum disimpan. Detail konfigurasi tersedia di [API](API.md) dan [Deployment](DEPLOYMENT.md). Dokumentasi vendor untuk sumber hasil pencarian tersedia di [Gemini Google Search Grounding](https://ai.google.dev/gemini-api/docs/google-search).

```bash
npm run test:smart-mailing
npm run build
npm start
```

Dengan server berjalan, jalankan `npm run test:smart-mailing:browser` untuk menguji alur impor, template, PDF, mock AI, backup dan pemakaian offline. Screenshot uji berada di `test-artifacts/smart-mailing/` dan dibuat dengan data uji. Atur `SMOKE_URL` jika server menggunakan port lain.

Jalankan `node tests/billing-smoke.mjs` dengan Vite aktif untuk memeriksa tanggal Excel, template Word, bubuhan gambar, master alamat, serta tata letak cetak A4 portrait.
