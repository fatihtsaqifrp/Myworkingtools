# Ruang Video

Buka **Lainnya → Ruang Video**. Isi nama, pilih apakah kamera dan mikrofon ingin diaktifkan, lalu pilih **Buat ruang**. Salin undangan untuk peserta lain. Setiap ruang menampung hingga delapan peserta. Tautan memberi akses masuk, jadi bagikan hanya kepada peserta yang diundang.

Pilih **Layar penuh** untuk memperbesar tampilan rapat dan tetap melihat kontrolnya. Tekan **Esc** untuk kembali. **Buka tab rapat** membuka tampilan tanpa navigasi Working Tools. Bila Anda sudah di ruang, tab baru membuka lobi untuk ruang yang sama dan dapat bergabung setelah Anda memilih **Bergabung**.

Bagian utama menampilkan galeri kamera atau layar bersama. Buka **Opsi → Fokus pembicara** untuk memperbesar peserta yang bicara. Tombol **Peserta** membuka daftar anggota ruang, dan **Chat** membuka percakapan di samping video pada desktop atau di bawah video pada ponsel. Pesan dikirim ke peserta yang sedang terhubung dan tersimpan sementara di tab, sehingga peserta yang masuk belakangan tidak menerima riwayat.

Saat berbagi layar, pilih **Pointer** lalu gerakkan penunjuk di atas pratinjau layar bersama di Ruang Video. Peserta yang membuka layar tersebut akan melihat titik merah. Pointer menunjuk konten di rapat. Untuk kembali ke pekerjaan lain, ganti tab atau jendela yang dibagikan melalui dialog browser.

Di **Opsi**, aktifkan **Sertakan audio layar** sebelum memilih **Bagikan layar**. Di pemilih browser, pilih tab atau layar yang mendukung audio dan centang opsi berbagi audio. Status **Audio layar dibagikan** muncul ketika trek tersedia bagi peserta. Pada browser yang hanya memberikan video, panggilan tetap menampilkan layar dengan status tanpa audio. Berbagi audio layar terpisah dari tombol mikrofon.

**Blur latar** memproses kamera di perangkat saat diaktifkan. Matikan bila perangkat terasa lambat. Ketersediaan blur, berbagi layar, dan audio tab bergantung pada browser serta OS. Gunakan Chromium desktop untuk alur lengkap.

**Rekam lokal** mengambil layar yang sedang ditampilkan atau grid kamera, serta audio rapat yang tersedia. Nama perekam tampil di ruang. Beri tahu peserta sebelum merekam. Biarkan tab terlihat selama merekam. Hasil sementara ada di memori tab dan berhenti pada batas 256 MiB. Klik **Unduh rekaman** sebelum menutup tab. Format bergantung pada dukungan browser. Rekaman tidak dikirim ke server.

## Konfigurasi produksi

Atur `LIVEKIT_URL` (alamat `wss://`), `LIVEKIT_API_KEY`, dan `LIVEKIT_API_SECRET` di layanan Node pada Render. Gunakan endpoint LiveKit Cloud atau LiveKit yang dikelola sendiri. Simpan kredensial pada server dan gunakan proyek LiveKit terpisah untuk aplikasi ini. Rotasi kredensial melalui konfigurasi deployment bila diperlukan.

Server Node menerbitkan token singkat untuk satu ruang. Audio, video, dan pointer melewati SFU LiveKit. Penyesuaian kualitas video mengikuti ukuran tampilan serta kapasitas koneksi. Untuk self-hosted, ikuti konfigurasi UDP dan TURN TLS LiveKit, serta pilih lokasi server dekat peserta. Batasi kuota provider dan pantau pemakaian bandwidth sebelum membuka akses lebih luas.

- [Deploy LiveKit](https://docs.livekit.io/transport/self-hosting/deployment/)
- [Ports dan firewall LiveKit](https://docs.livekit.io/transport/self-hosting/ports-firewall/)

Usulan berbagi infrastruktur media dengan Photobox dibahas di [audit sesi bersama Photobox](PHOTOBOX-AUDIT.md).

RTT di ruang mengukur waktu pulang-pergi antara browser dan server media ketika statistik tersedia. Label **TURN** terlihat ketika pasangan koneksi terpilih menggunakan relay. Browser yang melaporkan protokol relay menampilkan **TURN UDP**, **TURN TCP**, atau **TURN TLS**.

## Uji lokal

1. Jalankan `livekit-server --dev --bind 127.0.0.1 --node-ip 127.0.0.1`.
2. Jalankan `npm run build`, lalu start aplikasi dengan `LIVEKIT_URL=ws://127.0.0.1:7880 LIVEKIT_API_KEY=devkey LIVEKIT_API_SECRET=secret npm start`. Kredensial bawaan ini hanya untuk server pengembangan loopback.
3. Jalankan `npm run test:video-room:browser` dengan Chromium Playwright terpasang. Gunakan `SMOKE_URL` bila alamat aplikasi berbeda dari `http://127.0.0.1:10000/`.

Tes browser memakai tiga profil terpisah, kamera/mikrofon sintetis, dan layar sintetis untuk memeriksa jalur media lewat SFU lokal. Pemilihan layar asli, TURN pada jaringan yang memblokir UDP, dan performa pada perangkat fisik perlu diuji pada target deployment.

Untuk memeriksa fallback relay, jalankan tes dengan `SMOKE_FORCE_TURN=1` pada deployment yang menyediakan TURN. Untuk memeriksa TURN TLS secara khusus, jalankan dengan `SMOKE_FORCE_TURN=tls`. Mode TLS hanya memberikan URL `turns:` kepada peserta tamu dan memeriksa label **TURN TLS** serta penerimaan media. Ini menguji jalur fallback tanpa mengubah pengaturan jaringan perangkat. Gunakan perangkat kedua di jaringan lain untuk pemeriksaan lintas jaringan.

Model [MediaPipe Selfie Segmenter](https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/1/selfie_segmenter.tflite) oleh Google disajikan dari aplikasi. [Lisensi Apache 2.0](../public/video-effects/LICENSE.txt).
