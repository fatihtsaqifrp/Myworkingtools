<div align="center">
  <img src="public/favicon.svg" width="72" height="72" alt="Logo Fatih Working Tools">
  <h1>Fatih Working Tools</h1>
  <p>Olah dokumen, kelola data, dan berkolaborasi dari browser.</p>
  <p>
    <a href="https://tools.luminaspace.id/"><strong>Buka aplikasi</strong></a> ·
    <a href="https://github.com/fatihtsaqifrp/Myworkingtools/wiki/Home">Panduan pengguna</a> ·
    <a href="https://github.com/users/fatihtsaqifrp/projects/1/views/3">Timeline v3.0</a>
  </p>
</div>

## Apa yang bisa dilakukan

| Area | Contoh penggunaan |
| --- | --- |
| Dokumen | Gabungkan PDF, pindai dokumen, baca teks dengan OCR, lalu teruskan hasil ke alat lain yang kompatibel. |
| Office dan riset | Edit dokumen, tabel, dan presentasi, buat surat massal, atau olah sumber di Notebook Riset. |
| Keuangan dan utilitas | Catat transaksi, impor CSV, bagi tagihan, dan pindahkan data yang didukung lewat Backup Lokal. |
| Kolaborasi dan media | Buat Ruang Video, berbagi layar, rekam di perangkat, atau ambil foto bersama lewat Photobox. |
| Teknik, pendidikan, dan kesehatan | Gunakan kalkulator, olah workbook, buat kartu belajar, atau siapkan draf iLogbook. |

Pemrosesan yang didukung secara lokal berjalan di browser. Alat yang memakai layanan eksternal menjelaskan aliran datanya sebelum pemrosesan. Lihat [flowchart semua fitur](docs/FEATURE-FLOWS.md) dan [referensi fitur serta batas penggunaan](docs/FEATURE-REFERENCE.md).

## Mulai mengembangkan

Gunakan Node.js 22.

```sh
git clone https://github.com/fatihtsaqifrp/Myworkingtools.git
cd Myworkingtools
npm ci
npm run dev
```

Buka alamat yang ditampilkan Vite. Proyek memakai React, TypeScript, Vite PWA, Web Workers, dan server Node.js. Lihat [setup API lokal dan pengujian](CONTRIBUTING.md#menjalankan-aplikasi), [arsitektur](docs/ARCHITECTURE.md), dan [deploy Render](docs/DEPLOYMENT.md).

## Roadmap v3.0

**Release candidate 1 Desember 2027 · Target rilis 31 Desember 2027**

Fokus v3.0 adalah proyek lokal, resep dokumen, keandalan Ruang Video, dan pemulihan data. Mini revamp UI dijadwalkan 16–30 November. [Roadmap lengkap](docs/ROADMAP-V3.md) · [Epic Jira WTP-39](https://fatihtools.atlassian.net/browse/WTP-39) · [Changelog](CHANGELOG.md)

## Kontribusi

- [Laporkan bug atau usulkan fitur](https://github.com/fatihtsaqifrp/Myworkingtools/issues/new/choose). Gunakan [kanal keamanan privat](SECURITY.md) untuk kerentanan.
- Baca [panduan kontribusi](CONTRIBUTING.md), [kode etik](CODE_OF_CONDUCT.md), dan [pernyataan aksesibilitas](ACCESSIBILITY.md).

Kode proyek berlisensi [MIT](LICENSE). Komponen eksternal mengikuti [lisensi masing-masing](THIRD_PARTY.md).
