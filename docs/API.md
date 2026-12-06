# API Server

API ini dipakai aplikasi fatihworkingtools sendiri dan bukan kontrak publik yang stabil. Semua route dilayani origin yang sama oleh `server/index.mjs`; respons error umumnya JSON `{ "error": "..." }`. Status 503 biasanya berarti integrasi/provider belum dikonfigurasi.

## Endpoint

| Method | Path | Fungsi |
|---|---|---|
| `GET` | `/api/health` | Health check, identitas release, `ai: ok|degraded`, dan status enam lane Gemini tanpa nilai key |
| `GET`, `POST` | `/api/theme` | Baca atau ubah tema. POST memerlukan tema valid, admin key server, origin yang sama, serta batas percobaan |
| `POST` | `/api/short-links` | Buat slug pendek dari URL dan slug opsional; redirect dilakukan melalui `/{slug}` |
| `POST` | `/api/ocr` | OCR file multipart melalui OCR.space; dibatasi ukuran dan request per IP |
| `POST` | `/api/remove-background-cloud` | Kirim gambar ke withoutBG; batas body 20 MB |
| `GET` | `/api/withoutbg/credits` | Ambil kredit withoutBG |
| `POST` | `/api/convert-cloud` | Konversi file melalui CloudConvert; batas file 50 MB |
| `GET` | `/api/cloudconvert/quota` | Ambil kuota CloudConvert |
| `POST` | `/api/split-bill/parse` | Parsing bon menggunakan provider yang dikonfigurasi |
| `POST` | `/api/ai/research` | Buat job AI Research asynchronous |
| `POST` | `/api/ai/finance` | Jalankan prompt AI keuangan |
| `POST` | `/api/ai/relationship` | Analisis catatan hubungan |
| `POST` | `/api/ai/similarity` | Pemeriksaan kemiripan atau parafrase AI |
| `GET` | `/api/ai/jobs/:id` | Baca status/hasil job AI yang masih tersimpan |
| `POST` | `/api/ai/jobs/:id` | Batalkan job bila masih dapat dibatalkan |
| `GET`, `POST` | `/api/ilogbook/*` | Proxy ke layanan otomasi iLogbook opsional |

## Bentuk request dan privasi

- Endpoint berbasis file memakai `multipart/form-data`; endpoint AI memakai JSON. Bentuk field dapat berbeda antar alat—lihat pemanggil di `src/` dan handler server sebagai sumber kebenaran.
- Jangan mengirim file/teks sensitif sebelum pengguna memberi persetujuan di UI. Persetujuan tidak menggantikan kewajiban menjelaskan tujuan dan retensi provider.
- API key hanya berada di environment server. Jangan mengirim API key di request browser atau memasukkannya ke response/log.
- Job AI, link pendek, rate limit, dan tema manual memakai memori proses kecuali dinyatakan lain. Job kedaluwarsa dan seluruh data in-memory dapat hilang saat restart.
- Batas request dan response provider dapat berubah; sesuaikan tes dan dokumentasi setelah perubahan implementasi.

## Error umum

| Status | Arti umum |
|---|---|
| `400` | Field, JSON, file, atau parameter tidak valid |
| `401` / `403` | Kunci/akses provider salah atau request ditolak |
| `404` | Route atau job tidak ditemukan/kedaluwarsa |
| `409` | Slug pendek bentrok |
| `429` | Batas request/provider tercapai |
| `503` | Provider/key belum diatur, layanan sementara tidak tersedia, atau kapasitas sementara penuh |

Gunakan `npm start` setelah `npm run build` untuk mencoba server dan frontend production lokal. Smoke test integrasi memakai fixture sintetis dan mock; ia tidak menguji kredensial provider sungguhan.
