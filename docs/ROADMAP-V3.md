# Roadmap Myworkingtools v3.0 Revamp

Target rilis **31 Desember 2027**. Target release candidate **1 Desember 2027**. Jendela di bawah sudah terjadwal sebagai sprint mendatang di papan SCRUM WTP. Mulai 14 Januari setelah sprint yang sedang aktif. [Epic Jira WTP-39](https://fatihtools.atlassian.net/browse/WTP-39)

Myworkingtools sudah memiliki alat mandiri, handoff file sekali pakai, cadangan lokal, serta ruang video. Revamp memprioritaskan proyek yang bisa dibuka kembali, rangkaian tindakan berulang, dan jalur pemulihan yang teruji.

[Timeline GitHub Projects](https://github.com/users/fatihtsaqifrp/projects/1/views/3) · [Milestone GitHub v3.0](https://github.com/fatihtsaqifrp/Myworkingtools/milestone/4) · [Rilis Jira v3.0](https://fatihtools.atlassian.net/jira/software/projects/WTP/versions/10000)

| Tahap | Jadwal 2027 (WIB) | Jira | GitHub |
| --- | --- | --- | --- |
| 1. Proyek lokal | 2027-01-14 → 2027-02-28 | [WTP-41](https://fatihtools.atlassian.net/browse/WTP-41) | [#40](https://github.com/fatihtsaqifrp/Myworkingtools/issues/40) |
| 2. Resep dokumen | 2027-03-01 → 2027-04-30 | [WTP-46](https://fatihtools.atlassian.net/browse/WTP-46) | [#45](https://github.com/fatihtsaqifrp/Myworkingtools/issues/45) |
| 3. Kesiapan rapat | 2027-05-01 → 2027-06-30 | [WTP-44](https://fatihtools.atlassian.net/browse/WTP-44) | [#43](https://github.com/fatihtsaqifrp/Myworkingtools/issues/43) |
| 4. Photobox bersama | 2027-07-01 → 2027-08-31 | [WTP-28](https://fatihtools.atlassian.net/browse/WTP-28) | [#19](https://github.com/fatihtsaqifrp/Myworkingtools/issues/19) |
| 5. Rekonsiliasi keuangan | 2027-09-01 → 2027-09-30 | [WTP-42](https://fatihtools.atlassian.net/browse/WTP-42) | [#42](https://github.com/fatihtsaqifrp/Myworkingtools/issues/42) |
| 6. Pemulihan data | 2027-10-01 → 2027-10-31 | [WTP-45](https://fatihtools.atlassian.net/browse/WTP-45) | [#41](https://github.com/fatihtsaqifrp/Myworkingtools/issues/41) |
| 7. Sitasi riset dan beta | 2027-11-01 → 2027-11-15 | [WTP-43](https://fatihtools.atlassian.net/browse/WTP-43) | [#44](https://github.com/fatihtsaqifrp/Myworkingtools/issues/44) |
| 8. Mini revamp UI | 2027-11-16 → 2027-11-30 | [WTP-47](https://fatihtools.atlassian.net/browse/WTP-47) | [#47](https://github.com/fatihtsaqifrp/Myworkingtools/issues/47) |
| 9. Release candidate dan rilis | 2027-12-01 → 2027-12-31 | [WTP-40](https://fatihtools.atlassian.net/browse/WTP-40) | [#46](https://github.com/fatihtsaqifrp/Myworkingtools/issues/46) |

```mermaid
gantt
    title Myworkingtools v3.0 · 2027
    dateFormat YYYY-MM-DD
    axisFormat %b
    section Pengembangan
    Proyek lokal :p0, 2027-01-14, 2027-02-28
    Resep dokumen :p1, 2027-03-01, 2027-04-30
    Kesiapan rapat :p2, 2027-05-01, 2027-06-30
    Photobox bersama :p3, 2027-07-01, 2027-08-31
    Rekonsiliasi keuangan :p4, 2027-09-01, 2027-09-30
    Pemulihan data :p5, 2027-10-01, 2027-10-31
    Sitasi riset dan beta :p6, 2027-11-01, 2027-11-15
    section Penyelesaian
    Mini revamp UI :u, 2027-11-16, 2027-11-30
    Release candidate :milestone, rc, 2027-12-01, 0d
    Stabilisasi rilis :r, 2027-12-01, 2027-12-31
    Rilis v3.0 :milestone, launch, 2027-12-31, 0d
```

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

### 8. Mini revamp UI dan showcase

Pada 16–30 November, rapikan hierarki dashboard, aksi utama PDF, serta kepadatan kontrol Ruang Video. Gunakan logo, palet dan tema musiman yang ada. Cek keyboard, fokus, kontras dan overflow pada desktop dan mobile.

Simpan bukti di WTP-47: sebelum/sesudah, keputusan desain, tes dan PR. Untuk demo 3–5 menit, buka proyek lokal, jalankan resep dokumen dengan data sintetis, kemudian tunjukkan hasil dan pemulihan saat batal.

### 9. Validasi release candidate dan siapkan rilis v3.0

Target RC 1 Desember dan rilis 31 Desember 2027. Bekukan fitur, verifikasi staging lalu produksi, uji upgrade PWA dan pemulihan data v2, jalankan latihan rollback, dan perbarui changelog serta flowchart. Jalur wajib: dokumen, data dan video.

## Prioritas rilis

- Wajib lulus: resep dokumen lokal, pemulihan cadangan v2, dan pemulihan Ruang Video lintas jaringan.
- Peluncuran bertahap: Photobox bersama dapat tetap beta. Rekonsiliasi lanjutan dapat masuk v3.1 jika QA belum lulus.
- Persetujuan cloud tetap eksplisit. Pengulangan, membuka proyek dan pemulihan cadangan hanya memulihkan input yang didukung. Pengiriman tetap perlu tindakan pengguna sesuai alat.
- Jadwal dikaji ulang saat refinement dan ketika ada temuan beta yang memblokir rilis.
