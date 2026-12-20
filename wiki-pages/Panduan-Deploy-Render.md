## Dari kode ke layanan

1. Jalankan `npm ci` dan `npm run build`. Periksa [hasil pemeriksaan GitHub](https://github.com/fatihtsaqifrp/Myworkingtools/actions).
2. Hubungkan branch `main` ke Blueprint [render.yaml](https://github.com/fatihtsaqifrp/Myworkingtools/blob/main/render.yaml). Proyek memakai [Dockerfile](https://github.com/fatihtsaqifrp/Myworkingtools/blob/main/Dockerfile) dan menjalankan `npm start`.
3. Isi variabel yang diperlukan di Environment pada dashboard Render. Simpan nilai rahasia di sana. Lihat [pemetaan fitur dan variabel](https://github.com/fatihtsaqifrp/Myworkingtools/blob/main/docs/DEPLOYMENT.md).
4. Setelah deploy, periksa `/api/health`, buka halaman utama, dan cocokkan versi di footer dengan [versi sumber](https://github.com/fatihtsaqifrp/Myworkingtools/blob/main/src/app-version.ts).
5. Uji satu alat lokal dan satu fitur daring yang dikonfigurasi dengan data sintetis.

## Jika terjadi kendala

| Gejala | Periksa |
| --- | --- |
| Build gagal | Langkah pertama yang gagal di log Docker, versi Node dan lockfile |
| Layanan belum sehat | Log startup, port server, dan jalur health check |
| Satu penyedia gagal | Nama variabel, ketersediaan layanan, serta pesan galat tanpa membagikan nilai rahasia |

Blueprint mengaktifkan deploy saat ada commit pada branch yang tersambung. Push ke repositori Wiki dilakukan terpisah.

[Arsitektur](https://github.com/fatihtsaqifrp/Myworkingtools/blob/main/docs/ARCHITECTURE.md) · [API server](https://github.com/fatihtsaqifrp/Myworkingtools/blob/main/docs/API.md) · [Catatan verifikasi](https://github.com/fatihtsaqifrp/Myworkingtools/blob/main/docs/VERIFICATION.md)
