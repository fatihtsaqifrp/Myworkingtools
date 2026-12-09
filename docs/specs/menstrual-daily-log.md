# Catatan Harian Menstruasi

## Tujuan
Mencatat perdarahan, gejala, skala nyeri, catatan pribadi, dan ganti pembalut per tanggal di kalender lokal.

## Alur
1. Pilih tanggal di kalender atau tekan “Hari ini”.
2. Pilih intensitas, skala nyeri 0–10, gejala, dan catatan opsional.
3. Simpan; tanggal bertanda di kalender dan catatannya bisa dibuka, diedit, atau dihapus.
4. Tekan “Ganti rutin” atau “Ganti, sudah penuh” untuk langsung menyimpan jam ganti. Halaman menampilkan pengingat cek 3 jam setelah ganti terakhir.
5. Teman haid memberi dukungan dan panduan sesuai kondisi yang dipilih. Dua sela ganti yang berurutan dengan pembalut penuh dalam paling lama satu jam akan memunculkan panduan perdarahan deras.

## Data dan privasi
- Penyimpanan berversi `fwt.menstrual-daily.v1`, hanya di browser, masuk backup lokal.
- AI opsional mengirimkan pilihan aliran, skala nyeri, dan gejala ke Gemini setelah pengguna memberi persetujuan dan meminta pesan. Fitur ini menggunakan konfigurasi Gemini jalur riset.
- Batas 2.000 tanggal, 12 gejala, 144 pergantian per tanggal, dan 1.000 karakter per catatan. Catatan pribadi dan riwayat ganti pembalut disimpan di perangkat.
- Riwayat siklus rentang yang lama tetap dapat dibaca dan diedit.

## Kalender dan ekspor
- Kalender menandai catatan harian beserta intensitasnya, membedakannya dari rentang siklus dan prediksi.
- Ekspor `.ics` menyertakan catatan harian, skala nyeri, dan riwayat ganti pembalut. Impor mengenali kembali data harian dan mencegah tanggal duplikat.
- Analisis siklus tetap berdasarkan rentang siklus yang dicatat; catatan harian bersifat jurnal harian.

## Kriteria selesai
- [x] Catatan harian tersimpan, dapat diedit/dihapus, dan ditandai di kalender.
- [x] Backup memvalidasi skema versi harian.
- [x] `.ics` round-trip mencakup catatan harian.
- [x] Validasi unit, build, dan alur browser diuji, termasuk ekspor-impor dan persetujuan AI dengan layanan tiruan.
