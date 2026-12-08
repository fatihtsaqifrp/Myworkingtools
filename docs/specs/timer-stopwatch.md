# Modul: Timer dan Stopwatch

## Identitas dan tujuan
- **ID:** `timer-stopwatch`; kategori **Lainnya**. Menjalankan hitung mundur dan stopwatch lokal dengan waktu berbasis timestamp agar tab latar tidak membuat hitungan meleset.
- Pengguna: siapa pun yang butuh timer kerja/masak atau stopwatch sederhana.

## Alur dan contoh
1. Pilih hitung mundur atau stopwatch.
2. Atur durasi lalu mulai, jeda, lanjutkan, atau reset.
3. Saat timer selesai, bunyi WebAudio; notifikasi browser opsional hanya setelah pengguna klik tombol izin.

## Input, output, validasi
- Durasi timer: 1 detik sampai 24 jam.
- Countdown dihitung sebagai tenggat timestamp; stopwatch sebagai selisih timestamp dan akumulasi jeda.
- UI ID/EN; pesan dukungan notifikasi browser jujur.

## Batas, privasi, penyimpanan, ekspor
- Tanpa jaringan, AI, atau penyimpanan.
- Notifikasi hanya diminta setelah klik. Audio dibuat lokal melalui WebAudio.

## Tes dan kriteria selesai
- Unit: batas durasi, sisa waktu, pause/resume, elapsed stopwatch, format waktu.
- UI smoke: start/pause/resume/reset, notifikasi izin klik, suara lokal, ID/EN, 360/1280 px, tanpa request eksternal.
- [x] Implementasi, dokumentasi, unit, smoke, build, cek dua: install bersih, browser baru, countdown/pause/resume, stopwatch, notifikasi hanya sesudah klik, ID/EN, 360/1280 px, dashboard dibanding baseline, screenshot alat baru diinspeksi. Bunyi WebAudio sudah diimplementasikan; kualitas bunyi pada perangkat fisik perlu dicek manual.
