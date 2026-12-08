# Catatan Harian Menstruasi

## Tujuan
Mencatat kondisi setiap tanggal secara terpisah, termasuk intensitas perdarahan, gejala, dan catatan pribadi, langsung di kalender lokal.

## Alur
1. Pilih tanggal di kalender atau tekan “Hari ini”.
2. Pilih intensitas (tidak ada, bercak, ringan, sedang, deras), centang gejala, dan tulis catatan opsional.
3. Simpan; tanggal bertanda di kalender dan catatannya bisa dibuka, diedit, atau dihapus.

## Data dan privasi
- Penyimpanan berversi `fwt.menstrual-daily.v1`, hanya di browser, masuk backup lokal.
- Catatan tidak dikirim ke server. Batas 2.000 tanggal, 12 gejala per hari, dan catatan 1.000 karakter.
- Riwayat siklus rentang yang lama tetap dapat dibaca dan diedit.

## Kalender dan ekspor
- Kalender menandai catatan harian beserta intensitasnya, membedakannya dari rentang siklus dan prediksi.
- Ekspor `.ics` menyertakan catatan harian; impor mengenali ulang event harian dan mencegah tanggal duplikat.
- Analisis siklus tetap berdasarkan rentang siklus yang dicatat; catatan harian bersifat jurnal harian.

## Kriteria selesai
- [x] Catatan harian tersimpan, dapat diedit/dihapus, dan ditandai di kalender.
- [x] Backup memvalidasi skema versi harian.
- [x] `.ics` round-trip mencakup catatan harian.
- [ ] Unit, build, dan browser smoke diuji.
