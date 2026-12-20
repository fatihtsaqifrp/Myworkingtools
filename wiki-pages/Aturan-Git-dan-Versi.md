## Mulai dari salinan lokal

```bash
git clone https://github.com/fatihtsaqifrp/Myworkingtools.git
cd Myworkingtools
npm ci
npm run setup:hooks
git switch -c docs/perbaikan-panduan
```

Pilih awalan branch sesuai pekerjaan, misalnya `feat/`, `fix/`, atau `docs/`. Lihat [panduan kontribusi](https://github.com/fatihtsaqifrp/Myworkingtools/blob/main/CONTRIBUTING.md) untuk menjalankan dan menguji aplikasi.

## Nomor versi

Hook Git memperbarui `src/app-version.ts` dan menambahkan nomor versi ke pesan commit. Angka di kanan tingkat yang dinaikkan kembali ke nol.

| Nilai APP_VERSION_BUMP | Kapan dipakai |
| --- | --- |
| `update` | Perubahan rutin. Dipakai otomatis. |
| `module` | Perubahan satu modul |
| `category` | Perubahan besar satu kategori |
| `major` | Perubahan besar aplikasi |

## Sebelum push

Periksa `git diff --cached`, jalankan pengujian yang relevan dan `npm run build`. Hook setelah commit menulis riwayat ke `CHANGELOG.md`. Setelah commit terakhir, periksa perubahan lalu simpan dengan pesan khusus berikut agar hook tidak menambahkan entri baru tanpa akhir.

```bash
git add CHANGELOG.md
git commit -m "chore(changelog): checkpoint generated history"
git push -u origin HEAD
```

Buka [pull request](https://github.com/fatihtsaqifrp/Myworkingtools/pulls). Hindari force push ke riwayat bersama. Setelah perubahan Wiki masuk ke branch utama, pengelola dapat menjalankan `npm run wiki:sync` dari salinan terbaru.

[README](https://github.com/fatihtsaqifrp/Myworkingtools/blob/main/README.md) · [Changelog](https://github.com/fatihtsaqifrp/Myworkingtools/wiki/Changelog)
