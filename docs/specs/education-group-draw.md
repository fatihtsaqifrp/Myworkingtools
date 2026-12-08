# Pengacak Kelompok dan Undian

- **ID/kategori:** `education-groups`, Pendidikan & Akademik.
- **Tujuan/pengguna:** membagi daftar peserta secara acak dan seimbang untuk kelas, rapat, atau undian.
- **Alur:** tempel nama atau impor CSV/Excel → pilih jumlah kelompok atau peserta per kelompok → acak dan periksa hasil → ekspor.
- **Input/output:** satu nama per baris; hasil kelompok bernomor; pilihan seed membuat hasil bisa diulang.
- **Kasus tepi:** paling banyak 2.000 nama, baris kosong diabaikan, paling sedikit dua nama; jumlah grup/ukuran harus bilangan bulat valid. File maksimal 10 MB, impor mengambil kolom pertama dari sheet pertama.
- **Mode:** lokal. Tanpa penyimpanan atau API.
- **Ekspor:** JSON dan CSV dengan escaping.
- **Tes:** pembagian seimbang, seed reproduktif, acak kriptografis tanpa seed, batas, ekspor CSV.
- **Kriteria selesai:** [x] alat terdaftar di kategori Pendidikan dan pencarian; [x] impor CSV/XLSX; [x] seed/reproducibility dan crypto randomness; [x] ekspor CSV/JSON; [x] clean install, build, full unit suite dan production browser smoke; [x] screenshot dashboard dibanding baseline.
