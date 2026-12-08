# Dashboard discovery

- **ID/kategori:** `dashboard-discovery`, fitur tingkat aplikasi.
- **Tujuan/pengguna:** memudahkan semua pengguna menemukan alat melalui favorit, riwayat, profesi, dan keyboard.
- **Alur:** pilih alat atau bintangi kartu → buka lagi dari Favorit/Terakhir dipakai; opsional atur profesi; buka pencarian lewat kolom atau Ctrl/Cmd+K.
- **Input/output:** query judul/deskripsi ID/EN dan kategori; tombol panah memilih hasil, Enter membuka, Escape menutup. Tidak ada query dianggap command.
- **Kasus tepi:** storage rusak dibuang aman; riwayat dibatasi delapan ID yang terdaftar; alat tetap terlihat walau tidak cocok profesi.
- **Mode:** lokal saja.
- **Penyimpanan:** `fwt.favorites.v1`, `fwt.recent.v1`, `fwt.profession.v1`; tidak menyimpan isi pencarian.
- **Ekspor:** tidak relevan.
- **Tes:** unit validasi penyimpanan dan ranking fuzzy; browser keyboard/ID/EN, preferensi, favorit, recent, 360/1280 px.
- **Kriteria selesai:** [x] ID/EN search palette; [x] navigasi keyboard dan recent-first; [x] favorit/recent lokal; [x] mode profesi tanpa menyembunyikan alat; [x] clean-install/build/tests; [x] browser desktop/touch, ID/EN, 360/1280 px, dan screenshot dibanding baseline.
