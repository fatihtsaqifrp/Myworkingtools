# Riset fitur pelacak menstruasi

Tinjauan dokumentasi produk pada 20 Desember 2026. Perbandingan ini menilai alur pencatatan dan pelaporan. Akurasi klinis algoritme setiap produk tidak diuji.

| Aplikasi dan sumber | Fitur yang ditinjau | Keputusan untuk pelacak ini |
| --- | --- | --- |
| [Apple Health](https://support.apple.com/en-us/120356) | Ekspor PDF riwayat siklus hingga 12 bulan | Sediakan laporan 30, 90, 180, atau 365 hari tanpa catatan bebas dan prediksi. |
| [Flo](https://help.flo.health/hc/en-us/articles/4406826523284-Checking-your-cycle-predictions) | Hari siklus dan selisih dari prediksi | Tampilkan hari keberapa sejak awal haid dan berapa hari tersisa atau terlewat dari estimasi. |
| [Clue](https://support.helloclue.com/hc/en-us/articles/214434586-How-do-I-add-delete-or-rearrange-my-tracking-categories) | Kategori pencatatan yang bisa disesuaikan | Mulai dengan tiga isian opsional. Pengaturan ulang kategori belum tersedia. |
| [Samsung Health](https://www.samsung.com/us/support/answer/ANS10004563/) | Kondisi fisik dan suasana hati harian | Tambahkan suasana hati, energi, dan kualitas tidur. |
| [Google Health](https://support.google.com/googlehealth/answer/14237115) | Tren gejala dan siklus | Pisahkan tren harian yang dapat difilter dari analisis seluruh siklus. |
| [Garmin Connect](https://connect.garmin.com/features//menstrual-cycle-tracking/) | Pengingat haid dan prediksi | Gunakan pengingat kalender satu kali dengan jarak waktu pilihan pengguna. |
| [Euki](https://eukiapp.org/app-features) | Penyimpanan lokal dan pengingat | Pertahankan penyimpanan di browser. Gunakan judul netral pada alarm kalender. |
| [Cycles](https://cycles.app/articles/explore-cycles/all-about-partner-connect) | Akses pasangan yang dibatasi | Pengguna dapat memilih sendiri penerima PDF. Tidak ada pengiriman otomatis atau akses akun pasangan. |

## Cara membaca hasil

- Hari yang tidak diisi tidak menambah jumlah hari pencatatan. Skor nyeri nol tetap dihitung dan skor kosong dilewati.
- Setiap gejala dihitung paling banyak sekali pada tanggal yang sama. Satu tanggal bisa memiliki beberapa gejala.
- Untuk PDF, aliran berasal dari gabungan rentang dan catatan harian. Durasi yang melewati batas laporan dipotong dan diberi tanda. Jarak antarhaid hanya dihitung jika kedua tanggal mulai berada di dalam laporan.
- Pengingat .ics tidak menyertakan riwayat. Kalender penerima menangani alarm dan izin notifikasi. Jika prediksi berubah, pengguna perlu menghapus acara lama dan mengimpor ulang.
