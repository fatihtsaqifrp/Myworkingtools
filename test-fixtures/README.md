# Test Fixtures

Semua konten di direktori ini sintetis dan tidak memuat data pribadi atau data pasien.

Generated fixtures: PDF teks, PDF hasil scan, PDF 25 halaman, PNG/JPG/WebP, XLSX kecil/berantakan/besar 5.000 baris, CSV kecil/besar, DOCX, audio WebM singkat, video WebM singkat, dan file format salah.

Jalankan `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/path/to/chrome node scripts/generate-test-fixtures.mjs` untuk membuat ulang.

⚠️ Fixture PDF terenkripsi dan HEIC belum dapat dibuat di lingkungan ini: `qpdf` tidak tersedia dan encoder HEIC tidak terpasang. Uji manual yang tersisa: siapkan PDF password-only untuk kata sandi user/owner dan foto HEIC dari perangkat uji; pastikan tidak ada data pribadi. Jangan tandai skenario itu lulus tanpa mengujinya.
