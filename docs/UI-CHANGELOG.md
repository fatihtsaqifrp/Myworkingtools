# UI Change Log

Belum ada perubahan gaya atau layout yang diterapkan. Fase 0 tidak mengubah kode produk. Perubahan pesan dan flow yang tercatat di bawah tidak mengubah desain visual. Hook commit memperbarui teks nomor versi di footer; perbedaan teks dinamis ini bukan perubahan gaya/layout dan perlu diabaikan saat membandingkan piksel. Baseline screenshot dari commit yang sudah di-push tersedia di `test-artifacts/baseline-ui/`; lihat `docs/BASELINE.md`.

| Alat | Perubahan | Alasan UX |
|---|---|---|
| Pengaturan tema global | Saat server tidak memiliki `THEME_ADMIN_KEY`, UI menampilkan pesan setup dalam bahasa ID/EN; perubahan tema ditolak server dengan 503. | Menjelaskan langkah admin berikutnya dan mencegah penggunaan password publik yang sudah tertanam sebagai default. Tidak ada perubahan gaya atau layout. |
| Sensor PDF | Halaman yang disensor kini diratakan sebelum diekspor; UI menjelaskan bahwa teks pada halaman tersebut tidak lagi bisa dicari/disalin. | Menghapus isi asli yang sebelumnya masih bisa dipulihkan dari balik kotak hitam. Tidak ada perubahan gaya atau layout. |
