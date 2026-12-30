# Kebijakan Keamanan

## Melaporkan kerentanan

Kirim laporan lewat [GitHub Private Vulnerability Reporting](https://github.com/fatihtsaqifrp/Myworkingtools/security/advisories/new). Sertakan versi atau commit, modul yang terdampak, dampak yang diamati, dan langkah yang dapat diperiksa dengan data sintetis. Redaksi token, dokumen pribadi, dan data pengguna sebelum menyertakan bukti.

Gunakan kanal privat untuk berdiskusi dengan pengelola selama laporan ditinjau. Untuk masalah fungsi biasa, gunakan [formulir bug](https://github.com/fatihtsaqifrp/Myworkingtools/issues/new?template=bug.yml).

## Cakupan dan batas kepercayaan

Laporan diprioritaskan pada aplikasi publik yang aktif, branch `main`, API Node.js, worker di browser, dan otomasi iLogbook dalam repositori. Pada versi lama, sebutkan apakah dampaknya juga terlihat di build yang aktif.

- File, URL, pesan ruang, dan cadangan yang dimasukkan pengguna harus diperlakukan sebagai input tak tepercaya. Validasi ukuran, format, dan tujuan sebelum proses atau pemulihan.
- Jalur yang dijelaskan sebagai pemrosesan lokal harus menjaga sumber tetap di perangkat. Pengiriman file atau sumber ke provider harus mengikuti persetujuan yang ditampilkan alat.
- Kunci API harus berada di server. Akses ke ruang kolaborasi, hasil pekerjaan server, dan sesi iLogbook harus dibatasi ke pengguna atau sesi yang berhak.
- Batas request yang berlaku per proses dan penyimpanan sesi di memori punya keterbatasan saat restart atau deploy. Jelaskan kondisi yang memicu dampak dalam laporan.

Lihat [arsitektur](docs/ARCHITECTURE.md) dan [kontrak API](docs/API.md) untuk peta permukaan aplikasi.
