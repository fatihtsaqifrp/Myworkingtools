# Roadmap Myworkingtools v3.0 Revamp

Target rilis **31 Desember 2027**. Target release candidate **1 Desember 2027**. Periode di bawah adalah jendela rencana untuk refinement sprint. [Epic Jira WTP-39](https://fatihtools.atlassian.net/browse/WTP-39)

Myworkingtools sudah memiliki alat mandiri, handoff file sekali pakai, cadangan lokal, serta ruang video. Revamp memprioritaskan proyek yang bisa dibuka kembali, rangkaian tindakan berulang, dan jalur pemulihan yang teruji.

| Urutan | Periode 2027 | Deliverable | Jira |
| --- | --- | --- | --- |
| 1 | Jan–Feb | Buka kembali proyek lokal dari dashboard | [WTP-41](https://fatihtools.atlassian.net/browse/WTP-41) |
| 2 | Mar–Apr | Simpan resep dokumen yang bisa dijalankan ulang | [WTP-46](https://fatihtools.atlassian.net/browse/WTP-46) |
| 3 | Mei–Jun | Uji perangkat dan pulihkan rapat setelah ganti jaringan | [WTP-44](https://fatihtools.atlassian.net/browse/WTP-44) |
| 4 | Jul–Agu | Photobox bersama dengan sesi dua peserta | [WTP-28](https://fatihtools.atlassian.net/browse/WTP-28) |
| 5 | Sep | Rekonsiliasi mutasi tanpa menduplikasi transaksi | [WTP-42](https://fatihtools.atlassian.net/browse/WTP-42) |
| 6 | Okt | Pulihkan isi cadangan per modul dengan pratinjau perubahan | [WTP-45](https://fatihtools.atlassian.net/browse/WTP-45) |
| 7 | Nov | Buka kutipan Notebook Riset langsung ke sumber | [WTP-43](https://fatihtools.atlassian.net/browse/WTP-43) |
| 8 | Des | Validasi release candidate dan siapkan rilis v3.0 | [WTP-40](https://fatihtools.atlassian.net/browse/WTP-40) |

## Temuan dan kriteria penerimaan

### 1. Buka kembali proyek lokal dari dashboard

Dashboard sudah punya pencarian dan preferensi. Tambahkan proyek bernama yang menyimpan tautan alat serta referensi draf untuk Catatan Cepat, Office dan itinerary. Uji reload, penghapusan proyek, dan referensi yang sudah hilang. Pemulihan tidak mengirim data ke API.

[Referensi pembanding](https://learn.microsoft.com/en-us/windows/powertoys/workspaces)

### 2. Simpan resep dokumen yang bisa dijalankan ulang

Bangun di atas handoff WTP-33. Simpan urutan dan pengaturan scan → OCR → sensor → kompres. Jalankan dari satu input, tinjau sensor sebelum lanjut, dan ekspor PDF akhir. Uji pembatalan per langkah, memori, serta consent sebelum setiap jalur cloud.

[Referensi pembanding](https://www.ilovepdf.com/tr/blog/automate-pdf-tasks-with-ilovepdf-workflows)

### 3. Uji perangkat dan pulihkan rapat setelah ganti jaringan

Tambah ruang uji sebelum rapat untuk tes mikrofon, speaker, kamera, dan koneksi. Tampilkan petunjuk perbaikan serta status reconnect. Uji Wi-Fi ke seluler, TURN TLS dan audio berbagi layar pada browser yang mendukung. Catat RTT dan waktu pemulihan.

[Referensi pembanding](https://www.zoom.us/test/)

### 4. Photobox bersama dengan sesi dua peserta

Validasi transport bersama dan kesiapan peserta lintas jaringan. Foto dari rapat hanya setelah tiap peserta menyetujui. Lanjutkan tiket yang sudah ada.

### 5. Rekonsiliasi mutasi tanpa menduplikasi transaksi

Tambahkan pencocokan calon transaksi CSV ke buku aktif berdasarkan tanggal, nominal, dan referensi. Pengguna wajib memeriksa pasangan ambigu sebelum simpan. Uji impor ulang, pemisahan akun, saldo akhir, dan tampilan selisih sebelum tutup bulan.

[Referensi pembanding](https://actualbudget.org/docs/accounts/reconciliation/)

### 6. Pulihkan isi cadangan per modul dengan pratinjau perubahan

Perluas pratinjau cadangan yang ada dengan pilihan modul, ringkasan tambah/ganti, dan kemampuan membatalkan sebelum menulis. Uji cadangan v2, modul lain tetap utuh, impor ke profil berbeda, serta pemulihan jika proses gagal.

[Referensi pembanding](https://actualbudget.org/docs/backup-restore/restore/)

### 7. Buka kutipan Notebook Riset langsung ke sumber

Teks sitasi sudah muncul di jawaban. Tambahkan tautan dari sitasi yang valid ke halaman dan potongan sumber, tandai sitasi yang tidak cocok, serta simpan kutipan sebagai catatan Markdown dengan rujukan. Uji pergantian sumber dan penolakan consent. Sertakan regresi beta Engineering dan klinis melalui GitHub #4.

[Referensi pembanding](https://blog.google/innovation-and-ai/products/notebooklm-goes-global-support-for-websites-slides-fact-check/)

### 8. Validasi release candidate dan siapkan rilis v3.0

Target RC 1 Desember dan rilis 31 Desember 2027. Bekukan fitur, verifikasi staging lalu produksi, uji upgrade PWA dan pemulihan data v2, jalankan latihan rollback, dan perbarui changelog serta flowchart. Jalur wajib: dokumen, data dan video.

## Prioritas rilis

- Wajib lulus: resep dokumen lokal, pemulihan cadangan v2, dan pemulihan Ruang Video lintas jaringan.
- Peluncuran bertahap: Photobox bersama dapat tetap beta. Rekonsiliasi lanjutan dapat masuk v3.1 jika QA belum lulus.
- Persetujuan cloud tetap eksplisit. Pengulangan, membuka proyek dan pemulihan cadangan hanya memulihkan input yang didukung. Pengiriman tetap perlu tindakan pengguna sesuai alat.
- Jadwal dikaji ulang saat refinement dan ketika ada temuan beta yang memblokir rilis.
