# PDF Metadata Viewer & Sanitizer

## Identitas dan tujuan
- ID: `pdf-metadata-sanitizer`; kategori: PDF.
- Menampilkan metadata PDF umum lalu membuat salinan tanpa metadata yang didukung.
- Pengguna: siapa pun yang perlu memeriksa informasi dokumen sebelum berbagi.

## Alur dan contoh
1. Buka `Sensor atau buka PDF`, pilih PDF atau tekan **Coba dengan contoh**.
2. Pilih **Metadata** untuk melihat judul, penulis, subjek, pembuat, produsen, tanggal, dan XMP.
3. Hapus metadata; hasil diunduh sebagai PDF baru dan dibaca ulang untuk memastikan Info dictionary bersih.

## Input, output, validasi, pesan
- Input: PDF hingga batas yang diterapkan browser; PDF rusak atau terenkripsi yang tak dapat dibaca menampilkan error.
- Output: PDF salinan yang kehilangan Info dictionary umum dan referensi XMP.
- ID: “Metadata berhasil dihapus”; EN: “Metadata removed”. Kegagalan baca/simpan memberi pesan ID/EN.

## Kasus tepi dan batas
- XMP stream dihapus dari katalog. Metadata privat/embedded pada attachment, tanda tangan digital, dan struktur nonstandar tidak dijamin terhapus.
- Simpan ulang dapat membatalkan tanda tangan digital yang ada; peringatkan pengguna.
- PDF terenkripsi yang memerlukan kata sandi belum didukung.

## Mode dan penyimpanan
- Lokal sepenuhnya; tak ada unggahan atau penyimpanan persisten.
- Tidak ada kunci lokal, migrasi, atau backup.

## Ekspor
- Unduh PDF hasil sanitasi.

## Tes
- Unit: metadata Info dan XMP sintetis hilang setelah PDF hasil dimuat ulang; halaman tetap utuh.
- Browser: ID/EN, fixture contoh, unduh dan buka ulang hasil, viewport 360/1280, tanpa error/koneksi eksternal.

## Kriteria selesai
- [x] Ada spesifikasi.
- [ ] Pembacaan sebelum/sesudah dan sanitasi Info/XMP.
- [ ] Unit, build, browser smoke, dan cek bersih tercatat di `docs/VERIFICATION.md`.
- [ ] Batasan tanda tangan dan metadata tertanam dijelaskan.
