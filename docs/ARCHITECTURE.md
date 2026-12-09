# Arsitektur

Dokumen ini merangkum struktur dan batas utama fatihworkingtools. Rujuk kode untuk kontrak implementasi terbaru.

## Gambaran sistem

- **Frontend:** React 19 + TypeScript, dibangun dengan Vite dan Tailwind CSS. Aplikasi satu halaman menampilkan katalog alat dan modul.
- **Server:** Node.js HTTP server di `server/index.mjs` menyajikan `dist/`, endpoint API, WebSocket tema, dan integrasi layanan eksternal.
- **Penyimpanan pengguna:** mayoritas data alat disimpan di browser. Backup/restore bersifat manual. Link pendek, job AI, dan beberapa sesi server disimpan di memori proses, sehingga hilang ketika server restart/deploy.
- **PWA:** `vite-plugin-pwa` membuat manifest dan service worker. App shell dapat di-cache; worker fitur dan model besar dimuat saat dibutuhkan.

## Pemrosesan

PDF, tabel, gambar, audio/video, CAD, dan laporan yang berat dipisahkan ke Web Worker bila didukung. Worker menerima berkas/payload dari UI, mengirim progres, lalu mengembalikan `ArrayBuffer` atau pesan error. Pekerjaan browser tetap memakai RAM perangkat; batas ukuran dan dukungan format berbeda per alat.

Integrasi provider dilakukan server-side agar kunci API tidak masuk bundle browser. Sebagian alur meminta persetujuan sebelum mengirim file atau teks ke OCR.space, Gemini, withoutBG, atau CloudConvert. Tanpa konfigurasi server, endpoint terkait mengembalikan status setup seperti 503.

## Keamanan dan batas operasional

- Server mengirim CSP, `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, dan header cross-origin isolation yang dibutuhkan WASM.
- Endpoint yang mengubah data memeriksa origin dan/atau menerapkan batas request sesuai kebutuhan endpoint. Limit di memori bersifat per proses, bukan kuota global.
- Simpan secret hanya di environment server. Jangan menambahkan `.env`, token, data pasien, transaksi nyata, atau dokumen pribadi ke Git.
- Render Free dapat restart, tidur, dan membatasi CPU/RAM; data server dalam memori tidak persisten.

## Direktori utama

| Path | Isi |
|---|---|
| `src/components/tools/` | UI alat dan modul |
| `src/workers/` | Web Worker pemrosesan lokal |
| `src/i18n/` | Bahasa Indonesia dan Inggris |
| `src/utils/` | Logika domain dan helper browser |
| `server/` | HTTP API dan integrasi server |
| `tests/`, `test-fixtures/` | Unit test, smoke test, dan data sintetis |
| `docs/` | Audit, verifikasi, arsitektur, API, dan deploy |

Lihat [inventaris alat](INVENTORY.md), [kontrak API](API.md), dan [panduan deploy](DEPLOYMENT.md).

## Smart Mailing

- `src/components/tools/smart-mailing/` memuat workspace, buku alamat, editor template, pratinjau PDF, riwayat, serta impor dan ekspor. Dashboard memuatnya secara lazy.
- `src/utils/smart-mailing/` memvalidasi workspace, memindai templat data Excel dan data tabular, menyusun slot dalam mm, melakukan binding field, dan menghasilkan PDF vektor. Worker Excel dan PDF menjalankan pekerjaan batch di luar thread UI. PDF.js merender PDF yang sama untuk pratinjau.
- `smart-mailing:v1:workspace` memuat data dan ledger seed. IndexedDB `smart-mailing-assets` memuat aset biner. Backup Lokal memvalidasi keduanya dan mencoba rollback apabila pemulihan gagal.
- PWA menyimpan aset pekerja Smart Mailing dan PDF.js sesuai permintaan. Seed, alamat, dan PDF hasil cetak tidak menjadi aset service worker.
- `server/address-search.mjs` memvalidasi hasil pencarian publik dari Gemini Google Search Grounding pada lane `tools`. Buku alamat tidak dibutuhkan oleh server.

Lihat [Smart Mailing](SMART-MAILING.md) untuk alur pengguna, proses seed privat, dan pengujian.
