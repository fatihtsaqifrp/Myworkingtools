# iLogbook di layanan utama

Fitur tersedia pada menu **Kesehatan → Draft Logbook iLogbook**. Pemrosesan workbook berlangsung di Web Worker browser dan Gemini memakai endpoint AI Keuangan.

Otomasi Playwright berjalan sebagai proses headless di dalam Docker service Render utama. Halaman otomasi tersedia pada `/ilogbook-automation/`, memakai domain dan deployment yang sama. Tidak ada password aplikasi terpisah.
