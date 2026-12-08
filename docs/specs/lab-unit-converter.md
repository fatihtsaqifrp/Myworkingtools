# Konversi Satuan Laboratorium

- **ID/kategori:** `lab-unit-converter`, Kesehatan.
- **Tujuan:** mengonversi hasil laboratorium antara satuan umum dengan faktor yang terdokumentasi.
- **Pengguna:** tenaga kesehatan dan pembaca hasil lab; hasil bukan diagnosis.
- **Alur:** pilih analit → masukkan nilai dan satuan asal → baca/copy hasil konversi. Tombol contoh mengisi angka acuan.
- **Input/output:** angka positif terbatas 0–1.000.000; output presisi enam desimal dan rumus/faktor tampil. Pesan error ID/EN untuk angka tidak valid.
- **Kasus tepi:** nilai nol sah; nilai negatif, kosong, NaN, dan di atas batas ditolak. Tidak mengestimasi nilai klinis.
- **Mode:** lokal sepenuhnya; tidak memerlukan API.
- **Penyimpanan:** tidak menyimpan nilai pasien maupun riwayat; dataset referensi statis di `src/data/lab-units.json`.
- **Ekspor:** salin hasil ke clipboard.
- **Tes:** acuan glukosa 100 mg/dL ≈ 5,55 mmol/L; kreatinin 1,0 mg/dL ≈ 88,4 µmol/L; kolesterol total 200 mg/dL ≈ 5,17 mmol/L; hemoglobin 14 g/dL = 140 g/L; HbA1c 6,5% = 48 mmol/mol.
- **Kriteria selesai:** [x] data faktor dan sumber; [x] UI berada di menu Kesehatan; [x] validasi dan contoh; [x] tes angka acuan; [ ] cek kedua bersih dan visual produksi.
