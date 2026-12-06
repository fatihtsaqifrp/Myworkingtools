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
| `GEMINI_API_KEY` | Parsing bon Split Bill dan AI terkait | Hanya untuk fitur tersebut |
| `GEMINI_RESEARCH_API_KEY` | AI Research Studio, AI Keuangan, dan layanan internal yang dikonfigurasi memakai key ini | Hanya untuk fitur tersebut |
| `GEMINI_SIMILARITY_API_KEY` | Pemeriksa kemiripan dan parafrase | Hanya untuk AI kemiripan |
| `THEME_ADMIN_KEY` | Mengubah tema global secara manual | Opsional |
| `ENABLE_ILOGBOOK_AUTOMATION` | Menyalakan layanan otomasi iLogbook | `true` pada Blueprint saat ini |

`PORT`, `ILOGBOOK_PORT`, dan `RENDER_GIT_COMMIT` dikelola oleh platform atau server. Jika key provider tidak diatur, endpoint fitur terkait mengembalikan pesan setup dan umumnya status 503; fitur lokal tetap dapat digunakan bila tersedia.

## Batas runtime

Blueprint saat ini memilih Render Free: saat dokumentasi ini disusun, Free web service memiliki 0.1 CPU/512 MB RAM dan spin down setelah 15 menit tanpa trafik. Filesystem service bersifat ephemeral dan dapat hilang saat spin down, restart, atau deploy. Batas plan dapat berubah; cek [Render Free instance docs](https://render.com/docs/free) dan [compute plans](https://render.com/docs/compute-plans) sebelum mengandalkan kapasitas/availability. Short link dan job AI disimpan di memori proses, bukan penyimpanan permanen. Browser menjalankan sebagian besar pemrosesan dan mempertahankan data pengguna secara lokal. iLogbook memakai Chromium dan dapat memerlukan memori/waktu lebih banyak.

Jangan menganggap mock API lokal sebagai uji akun provider. Sebelum fitur cloud diandalkan, verifikasi key, akses model/kuota, izin, dan respons provider dari deployment terkontrol tanpa mengirim data pengguna nyata.
