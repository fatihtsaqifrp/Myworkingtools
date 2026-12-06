# Panduan Deploy Render

Service menggunakan Docker Blueprint dari `render.yaml`, menjalankan `npm start`, dan memeriksa health di `/api/health`. Branch `main` memicu auto-deploy saat push.

1. Sambungkan repository dan branch `main` ke Blueprint.
2. Atur secret di Environment Render: `OCR_SPACE_API_KEY`, `WITHOUTBG_API_KEY`, `CLOUDCONVERT_API_KEY`, `GEMINI_API_KEY`, `GEMINI_RESEARCH_API_KEY`, `GEMINI_SIMILARITY_API_KEY`; `THEME_ADMIN_KEY` opsional.
3. Jalankan `npm run build` dan pastikan health check deployment lulus.
4. Pantau log build/runtime dan uji fitur cloud dengan data sintetis sebelum digunakan.

Blueprint memakai Render Free: plan yang terdokumentasi saat ini memiliki 0.1 CPU/512 MB RAM dan spin down setelah 15 menit idle; filesystem-nya sementara. Batas dapat berubah—lihat [batas Free Render](https://render.com/docs/free). Link pendek dan job AI disimpan di memori server dan hilang saat restart. Sebagian besar data alat disimpan di browser pengguna. Jangan masukkan key ke repository.

Rincian variabel dan keterbatasan ada pada [docs/DEPLOYMENT.md](https://github.com/fatihtsaqifrp/Myworkingtools/blob/main/docs/DEPLOYMENT.md).
