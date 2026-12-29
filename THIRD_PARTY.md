# Komponen pihak ketiga

[Lisensi MIT proyek](LICENSE) berlaku untuk kode asli dan dokumentasi fatihworkingtools. Pustaka, font, model, dan aset dari pihak lain tetap mengikuti ketentuan masing-masing.

| Komponen | Penggunaan | Lisensi dan referensi |
| --- | --- | --- |
| [BiRefNet Lite 512](https://huggingface.co/studioludens/birefnet-lite-512) | Penghapusan latar di browser | [MIT](https://huggingface.co/studioludens/birefnet-lite-512/blob/962e67969ec6acec9c19fab76acee4f5e22e990c/LICENSE) |
| [@ffmpeg/core](https://www.npmjs.com/package/@ffmpeg/core/v/0.12.10) | Pemrosesan media dan video Photobox melalui WebAssembly | [GPL-2.0-or-later](https://www.gnu.org/licenses/old-licenses/gpl-2.0.html) · [Proyek sumber](https://github.com/ffmpegwasm/ffmpeg.wasm) |
| [@ffmpeg/ffmpeg dan @ffmpeg/util](https://github.com/ffmpegwasm/ffmpeg.wasm) | Antarmuka JavaScript untuk pemrosesan media | MIT |
| [Fredoka](public/fonts/fredoka/latin.woff2) | Judul dan navigasi | [SIL Open Font License 1.1](public/fonts/fredoka/OFL.txt) · © 2016 The Fredoka Project Authors |
| [Instrument Sans](public/fonts/instrument-sans/latin.woff2) | Antarmuka aplikasi | [SIL Open Font License 1.1](public/fonts/instrument-sans/OFL.txt) · © 2022 The Instrument Sans Project Authors |
| [Noto Sans](public/fonts/smart-mailing/NotoSans-Regular.ttf) | Dokumen PDF Smart Mailing | [SIL Open Font License 1.1](public/fonts/smart-mailing/OFL.txt) · © 2018 The Noto Project Authors |

## PaddleOCR lokal

Worker [PaddleOCR.js 0.4.2](https://github.com/PaddlePaddle/PaddleOCR/tree/main/paddleocr-js) menggunakan OpenCV.js dan ONNX Runtime Web 1.24.3. [Lisensi Apache 2.0 dan MIT](public/licenses/paddle-ocr.txt). Arsip model [deteksi](https://paddle-model-ecology.bj.bcebos.com/paddlex/official_inference_model/paddle3.0.0/PP-OCRv5_mobile_det_onnx_infer.tar) dan [pengenalan Latin](https://paddle-model-ecology.bj.bcebos.com/paddlex/official_inference_model/paddle3.0.0/latin_PP-OCRv5_mobile_rec_onnx_infer.tar) dikemas ulang dalam format ustar dengan hanya `inference.onnx` dan `inference.yml` asli. Saat memperbarui SDK, cocokkan versi worker, runtime WASM, jalur aset dan protokol pesan, lalu jalankan pengujian browser produksi.

## Sebelum mendistribusikan ulang

Periksa versi dan lisensi dependensi di [package-lock.json](package-lock.json). Build produksi menghasilkan [daftar lisensi bundel web](https://tools.luminaspace.id/third-party-licenses.txt) di `dist/third-party-licenses.txt`. Daftar ini mencakup modul yang terdeteksi Vite di bundel utama. Worker, berkas WASM, aset terpisah, layanan eksternal dan paket server perlu ditinjau tersendiri.

Untuk distribusi FFmpeg, periksa [panduan proyek FFmpeg](https://ffmpeg.org/legal.html) dan kewajiban penyediaan sumber yang sesuai dengan biner yang dibagikan. Tautan proyek di atas hanya menunjukkan asal komponen.
