# Audit sesi bersama Photobox

## Yang berhasil diuji

Pada 30 Desember 2026, Photobox produksi diuji dengan dua profil Chromium pada viewport 1280 px dan 390 px, di satu jaringan. Keduanya memakai kamera sintetis. Pratinjau langsung tersambung dan dua pengambilan mengisi grid pada kedua profil. Waktu dari klik hingga hasil tiba sekitar 4,5–4,7 detik, termasuk hitung mundur. Unduhan grid memiliki header JPEG dan MP4 yang valid. Pengujian ini belum mencakup kamera fisik Photobox, Safari, kualitas cetak, atau lintas operator.

## Rekomendasi

Gunakan **LiveKit** untuk pratinjau Photobox bersama dan pertahankan alur fotografi serta ekspor di browser. Mulai dengan dua peserta. Setelah stabil, Ruang Video dapat menawarkan **Ambil foto bersama**, dengan persetujuan terpisah dari setiap peserta yang ingin masuk ke foto.

| Area | Kondisi sekarang | Perubahan yang disarankan |
| --- | --- | --- |
| Pratinjau | WebRTC memakai STUN. Jika sambungan langsung gagal, JPEG kecil dikirim berkala lewat WebSocket. | Gunakan trek kamera LiveKit dan fallback TURN untuk pratinjau yang lebih lancar di jaringan berbeda. |
| Undangan | Sesi memakai kode pendek dan state berada di proses server yang melayani WebSocket. | Gunakan tautan undangan berentropi tinggi, batas percobaan dan persetujuan masuk. Verifikasi kewenangan pengatur sesi sebelum menerima perubahan grid dan shutter. |
| Sinkronisasi pose | Hitung mundur dimulai saat pesan tiba di perangkat. | Sinkronkan jam sesi, kirim waktu shutter target, dan tunggu setiap kamera menyatakan siap. Gunakan paket kecil yang andal untuk kontrol dan konfirmasi. |
| Foto dan Live Photo | Foto dan klip diserialisasi sebagai base64 untuk WebSocket. Klip dibatasi agar muat dalam pesan. | Ambil foto dari kamera lokal untuk menjaga resolusi. Kirim JPEG dan klip dengan transfer biner yang dibatasi ukuran, progres, dan percobaan ulang. |
| Ekspor | Kanvas dan MediaRecorder menyusun grid. Worker FFmpeg mengonversi WebM ke MP4 bila diperlukan. | Pertahankan ekspor lokal dan jalur Solo, termasuk fallback WebM untuk perangkat yang kesulitan mengonversi. |

Untuk pratinjau, gunakan trek video LiveKit. Untuk shutter dan status siap, gunakan [paket data ringkas](https://docs.livekit.io/transport/data/packets/). Kirim file hasil pose melalui [byte streams](https://docs.livekit.io/transport/data/byte-streams/) dan tampilkan status penerimaannya sebelum menandai grid lengkap. Peserta harus memilih ikut sebelum frame kamera mereka disimpan atau dibagikan.
