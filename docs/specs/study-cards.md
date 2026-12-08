# Kartu Belajar & Kuis

- **ID/menu:** `study-cards`, Pendidikan.
- **Alur:** buat kartu tanya-jawab satu per satu atau tempel beberapa baris dengan format `pertanyaan | jawaban`; belajar dengan membalik kartu dan menilai ingatan; mulai kuis pilihan ganda.
- **Data:** maksimal 500 kartu, 2.000 karakter per sisi. Tersimpan lokal di `fwt.study-cards.v1`, tervalidasi saat backup situs, dan dapat impor/ekspor JSON.
- **Privasi:** tanpa API, login, atau pengiriman data.
- **Kasus kuis:** hanya membuat soal untuk jawaban yang memiliki pilihan lain yang berbeda; kartu dengan jawaban sama tidak digunakan untuk soal ambigu.
- **Verifikasi:** [x] validasi skema dan batas; [x] tambah satuan/massal; [x] belajar dan kuis selesai; [x] simpan, backup, JSON round-trip; [x] browser desktop/mobile tanpa page error.
