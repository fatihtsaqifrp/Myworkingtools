# Komponen pihak ketiga

[Lisensi MIT proyek](LICENSE) berlaku untuk kode asli dan dokumentasi fatihworkingtools. Pustaka, font, model, dan aset dari pihak lain tetap mengikuti ketentuan masing-masing.

| Komponen | Penggunaan | Lisensi dan referensi |
| --- | --- | --- |
| [@ffmpeg/core](https://www.npmjs.com/package/@ffmpeg/core/v/0.12.10) | Pemrosesan media dan video Photobox melalui WebAssembly | [GPL-2.0-or-later](https://www.gnu.org/licenses/old-licenses/gpl-2.0.html) · [Proyek sumber](https://github.com/ffmpegwasm/ffmpeg.wasm) |
| [@ffmpeg/ffmpeg dan @ffmpeg/util](https://github.com/ffmpegwasm/ffmpeg.wasm) | Antarmuka JavaScript untuk pemrosesan media | MIT |
| [Noto Sans](public/fonts/smart-mailing/NotoSans-Regular.ttf) | Dokumen PDF Smart Mailing | [SIL Open Font License 1.1](public/fonts/smart-mailing/OFL.txt) · © 2018 The Noto Project Authors |

## Sebelum mendistribusikan ulang

Periksa versi dan lisensi dependensi di [package-lock.json](package-lock.json). Build produksi menghasilkan [daftar lisensi bundel web](https://tools.luminaspace.id/third-party-licenses.txt) di `dist/third-party-licenses.txt`. Daftar ini mencakup modul yang terdeteksi Vite di bundel utama. Worker, berkas WASM, aset terpisah, layanan eksternal dan paket server perlu ditinjau tersendiri.

Untuk distribusi FFmpeg, periksa [panduan proyek FFmpeg](https://ffmpeg.org/legal.html) dan kewajiban penyediaan sumber yang sesuai dengan biner yang dibagikan. Tautan proyek di atas hanya menunjukkan asal komponen.
