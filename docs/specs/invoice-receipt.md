# Invoice dan Kwitansi

- **ID/kategori:** `invoice-receipt`, Keuangan.
- **Tujuan/pengguna:** membuat invoice atau kuitansi sederhana dan PDF A4 secara lokal.
- **Alur:** isi penjual/pembeli → tambah barang/jasa dan tarif pajak yang dipilih sendiri → tinjau total/pembulatan → unduh PDF.
- **Input/output:** nomor otomatis namun dapat diedit, tanggal, penjual/pembeli, baris item (jumlah, harga, diskon %), pajak %, catatan, logo dan tanda tangan opsional. Mode kwitansi menyediakan area tempel meterai fisik.
- **Kasus tepi:** maksimal 100 item; jumlah 0–1.000.000 dengan 3 desimal, harga IDR integer 0–1 triliun, diskon/pajak 0–100%. Pembulatan tiap baris dan pajak ke rupiah terdekat; tidak menghitung tarif pajak resmi.
- **Mode:** lokal saja; tarif pajak diisi pengguna dan bukan nasihat pajak.
- **Penyimpanan:** satu draft `fwt.invoice.v1`, berversi dan tervalidasi, ikut backup. Logo/TTD PNG/JPEG lokal maksimal 500 KB masing-masing.
- **Ekspor:** PDF A4, termasuk logo/TTD bila tersedia.
- **Tes:** perhitungan subtotal/diskon/pajak/pembulatan, batas/validasi, draft schema, PDF valid.
- **Kriteria selesai:** [x] kartu menu Keuangan; [x] invoice/kuitansi; [x] autosave/restore dan backup; [x] PDF A4 dapat dibuka ulang; [x] build/unit/browser smoke ID/EN; [ ] clean install/full suite.
