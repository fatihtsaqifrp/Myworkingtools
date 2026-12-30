# Demo Working Tools

Buka [portofolio Fatih](https://fatih.luminaspace.id/), lalu pilih **Tools** untuk membuka [dasbor Working Tools](https://tools.luminaspace.id/) di tab baru. Di ponsel, buka menu navigasi untuk menemukan **Tools**. Kedua halaman bisa dibuka tanpa akun.

## Coba dengan data sintetis

1. Cari **Gabungkan PDF**, pilih **Coba dengan contoh**, lalu gabungkan dan buka hasil unduhan. Hasil yang diharapkan adalah dua halaman sesuai urutan file.
2. Untuk mencoba pemulihan, buka dasbor di profil browser yang kosong. Buat tiga catatan sintetis lewat **Catatan Cepat**. Pilih **Backup lokal**, unduh cadangan, lalu pulihkan di profil kosong kedua. Cocokkan judul, isi, dan tag ketiga catatan setelah halaman dimuat ulang.

Gunakan profil baru untuk demo pemulihan agar cadangan dan file uji hanya berisi data sintetis. Pemulihan dapat mengganti data yang sesuai pada profil tujuan. Simpan cadangan uji di perangkat dan hapus setelah selesai.

## Hasil pengujian

Pengujian produksi pada 30 Desember 2026 menggunakan Chromium dan rilis aplikasi `4a4cc8c`.

| Alur | Hasil |
| --- | --- |
| Profil ke dasbor | Lulus pada desktop 1440 × 900 dan emulasi ponsel 390 × 900. Setelah menutup tab dasbor, profil tetap di posisi semula. |
| Penggabungan PDF | Dua halaman sintetis tergabung sesuai urutan. PDF rusak disebut dalam peringatan dan dilewati. Percobaan ulang dengan dua PDF valid berhasil tanpa muat ulang. |
| Pemulihan catatan | Tiga catatan yang dipulihkan di profil kosong cocok setelah muat ulang. Cadangan JSON rusak ditolak dan isi catatan tetap sama. |
