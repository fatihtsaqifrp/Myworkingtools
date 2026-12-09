# Deploy ke Render

## Cara deploy

Repo menggunakan Blueprint `render.yaml` dan Dockerfile di root. Blueprint membuat satu web service Docker bernama `fatihworkingtools`, menjalankan `npm start`, memakai health check `/api/health`, dan mengaktifkan auto-deploy ketika ada commit baru di branch yang tersambung.

1. Sambungkan repo dan branch `main` ke Blueprint Render.
2. Isi secret yang diperlukan melalui **Environment** di dashboard Render. Jangan simpan secret di `render.yaml` atau Git; entri `sync: false` meminta nilai diisi pada dashboard.
3. Pastikan build lokal lulus dengan `npm run build` dan deployment menjadi healthy pada `/api/health`.
4. Untuk merilis perubahan, merge ke `main` lalu `git push origin main`. Render membangun Docker image dan deploy sesuai konfigurasi service.

## Environment server

| Variable | Dipakai untuk | Wajib? |
|---|---|---|
| `OCR_SPACE_API_KEY` | OCR satuan dan batch | Hanya untuk OCR cloud |
| `WITHOUTBG_API_KEY` | Hapus latar cloud dan cek kredit | Hanya untuk mode cloud |
| `CLOUDCONVERT_API_KEY` | Konversi cloud dan kuota | Hanya untuk mode CloudConvert |
| `GEMINI_API_KEY` | Lane `receipt`: parsing bon Split Bill dan analisis hubungan | Opsional per fitur |
| `GEMINI_RESEARCH_API_KEY` | Lane `research`: AI Research Studio, AI Keuangan, dan draft iLogbook | Opsional per fitur |
| `GEMINI_SIMILARITY_API_KEY` | Lane `similarity`: pemeriksa kemiripan dan parafrase | Opsional per fitur |
| `GEMINI_TOOLS_API_KEY` | Lane `tools`: modul AI teks berikutnya | Opsional sampai fitur dipakai |
| `GEMINI_MEDIA_API_KEY` | Lane `media`: modul AI multimodal/berat berikutnya | Opsional sampai fitur dipakai |
| `GEMINI_FALLBACK_API_KEY` | Lane cadangan otomatis; tidak dipakai langsung oleh fitur | Sangat disarankan |
| `GEMINI_MODEL` | Model default untuk semua lane | Opsional; default mempertahankan model lama tiap lane |
| `GEMINI_MODEL_<LANE>` | Override model per lane, mis. `GEMINI_MODEL_RESEARCH` | Opsional |
| `THEME_ADMIN_KEY` | Mengubah tema global secara manual | Opsional |
| `ENABLE_ILOGBOOK_AUTOMATION` | Menyalakan layanan otomasi iLogbook | `true` pada Blueprint saat ini |

`PORT`, `ILOGBOOK_PORT`, dan `RENDER_GIT_COMMIT` dikelola oleh platform atau server. Setiap key Gemini sebaiknya berasal dari proyek Google berbeda agar kuota proyek lebih terpisah. Saat key lane tidak ada, layanan mencoba lane fallback; bila primary dan fallback tidak tersedia, job AI mengembalikan pesan **Belum aktif** yang menyebut environment yang perlu diatur. Respons 429/kuota atau 503 menandai lane cooldown mulai 60 detik, kemudian berlipat sampai maksimal 10 menit, dan mencoba fallback. Jika fallback juga tidak siap, pengguna menerima pesan kuota penuh dan waktu coba ulang. `GET /api/health` hanya mengembalikan `ai: ok|degraded` dan status lane `active|not_configured|cooldown`; tidak pernah mengembalikan key.

`.env.example` memuat nama variabel tanpa nilai rahasia. Salin ke `.env` untuk lokal; `.env` diabaikan Git. Di Render, `render.yaml` mendaftarkan seluruh enam key dengan `sync: false`, lalu isi nilainya lewat dashboard.

## Batas runtime

Blueprint saat ini memilih Render Free: saat dokumentasi ini disusun, Free web service memiliki 0.1 CPU/512 MB RAM dan spin down setelah 15 menit tanpa trafik. Filesystem service bersifat ephemeral dan dapat hilang saat spin down, restart, atau deploy. Batas plan dapat berubah; cek [Render Free instance docs](https://render.com/docs/free) dan [compute plans](https://render.com/docs/compute-plans) sebelum mengandalkan kapasitas/availability. Short link dan job AI disimpan di memori proses, bukan penyimpanan permanen. Browser menjalankan sebagian besar pemrosesan dan mempertahankan data pengguna secara lokal. iLogbook memakai Chromium dan dapat memerlukan memori/waktu lebih banyak.

Jangan menganggap mock API lokal sebagai uji akun provider. Sebelum fitur cloud diandalkan, verifikasi key, akses model/kuota, izin, dan respons provider dari deployment terkontrol tanpa mengirim data pengguna nyata.

## Smart Mailing

Alur lokal menggunakan deployment Render yang sudah ada. Untuk mengaktifkan pencarian publik, konfigurasikan `GEMINI_TOOLS_API_KEY` di Render. `GEMINI_MODEL_TOOLS` dapat menunjuk model Gemini yang mendukung Google Search Grounding. Lane tetap memakai `GEMINI_FALLBACK_API_KEY` sesuai konfigurasi existing. Impor alamat, template, PDF, dan Backup Lokal tetap tersedia tanpa key.

Workbook dan seed internal disimpan di luar repo, build context Docker, `public/`, dan `dist/`. Buat dan distribusikan seed lewat alur [Smart Mailing](SMART-MAILING.md). Pengguna mengimpor sekali per profil browser dan memuat ulang hanya untuk versi data yang memang akan diterapkan.
