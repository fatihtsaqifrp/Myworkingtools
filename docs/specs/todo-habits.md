# Modul: To-do dan Habit Tracker

## Identitas dan tujuan
- **ID:** `todo-habits`; kategori **Lainnya**. Mengelola tugas bertenggat dan kebiasaan harian dengan streak.
- Pengguna: individu yang membutuhkan daftar kerja pribadi sederhana.

## Alur dan contoh
1. Tambahkan tugas dengan prioritas/tenggat atau kebiasaan.
2. Tandai tugas selesai dan centang kebiasaan hari ini.
3. Lihat streak dan ekspor JSON/CSV.

## Input, output, validasi
- Tugas memiliki judul wajib, tenggat opsional, prioritas (rendah/sedang/tinggi), tag, dan status selesai.
- Habit memiliki nama wajib dan daftar tanggal centang.
- Streak memakai tanggal kalender lokal pengguna; hari ini atau kemarin menjadi titik awal streak.
- Batas 500 tugas dan 100 habit; nilai kosong ditolak.
- UI ID/EN.

## Batas, privasi, penyimpanan, ekspor
- `localStorage` key `fwt.todo-habits.v1`, skema 1; malformed state diabaikan tanpa menimpa.
- Data lokal dan ikut ekspor JSON/CSV atas klik; tidak dikirim ke server.
- Tidak ada migrasi dari versi sebelumnya karena modul baru.

## Tes dan kriteria selesai
- Unit: validasi, simpan/pulihkan JSON, streak, batas, CSV escaping.
- UI smoke: tambah/edit selesai/toggle, restore setelah reload, unduhan JSON/CSV, ID/EN, mobile/desktop, no external request.
- [x] Implementasi, dokumentasi, unit, smoke, build, cek dua: `npm ci` bersih, browser baru, data task/habit tersimpan setelah reload, ekspor terbuka ulang, backup tervalidasi, ID/EN, 360/1280 px. Dashboard dibanding baseline dan screenshot layar baru diinspeksi.
