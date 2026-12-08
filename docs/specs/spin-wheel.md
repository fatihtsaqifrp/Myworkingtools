# Spin Wheel · Roda Pilihan

- **ID/menu:** `spin-wheel`, Pendidikan.
- **Alur:** tulis satu pilihan per baris, periksa irisan roda, putar, lalu baca hasilnya setelah animasi berhenti.
- **Batas:** minimal 2 dan maksimal 16 pilihan; maksimal 40 karakter per pilihan. Nama berulang diperbolehkan dan masing-masing menjadi irisan/peluang tersendiri.
- **Keacakan:** indeks pemenang dipilih dengan `crypto.getRandomValues` dan rejection sampling agar rentang indeks tidak bias; `Math.random` menjadi fallback bila Web Crypto tidak tersedia.
- **Privasi:** daftar hanya berada pada state halaman, tidak disimpan atau dikirim.
- **Verifikasi:** [x] validasi jumlah pilihan; [x] animasi berhenti tepat di irisan yang dipilih; [x] browser desktop/mobile tanpa overflow atau page error.
