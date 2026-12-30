# Usulan fitur dan sinkronisasi Jira

Pengguna masuk ke GitHub lewat tautan **Usulkan fitur** di footer, lalu mengisi kebutuhan dan hasil yang diharapkan. Formulir membuat issue publik. Gunakan contoh fiktif dan jangan masukkan data pribadi.

```mermaid
flowchart TD
    A["Footer · Usulkan fitur"] --> B["Isi formulir GitHub"]
    B --> C["Issue publik dibuat"]
    C --> D["Otomasi memeriksa issue setiap jam"]
    D --> E{"Issue sesuai formulir?"}
    E -->|Tidak| F["Lewati"]
    E -->|Ya| G{"Task dengan label issue sudah ada?"}
    G -->|Ya| F
    G -->|Belum| H["Buat Task WTP dengan tautan issue"]
    G -->|Pencarian gagal| I["Periksa lagi pada jadwal berikutnya"]
```

## Verifikasi

- Periksa versi yang aktif di [health check produksi](https://tools.luminaspace.id/api/health) dan klik tautan dari footer.
- Kirim usulan dengan dua judul bagian bawaan. Catat nomor issue.
- Setelah otomasi berjalan, cari `project = WTP AND labels = "myworkingtools-gh-N"` di Jira, dengan `N` sebagai nomor issue. Pastikan ada satu task dengan tautan ke issue.
- Periksa hasil eksekusi **Sinkronisasi ide Myworkingtools** di Scheduled jika task belum muncul. Saat pemeriksaan menemukan task dengan label yang sama, otomasi melewatinya.

[Formulir GitHub](https://github.com/fatihtsaqifrp/Myworkingtools/issues/new?template=feature.yml) · [Tiket GitHub #36](https://github.com/fatihtsaqifrp/Myworkingtools/issues/36) · [Tiket Jira WTP-36](https://fatihtools.atlassian.net/browse/WTP-36)
