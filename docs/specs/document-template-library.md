# Pustaka Template Dokumen

- **ID/kategori:** `document-template-library`, Dokumen/Office Suite.
- **Tujuan/pengguna:** menyusun dokumen kerja umum dari contoh yang bisa diisi dan disunting.
- **Alur:** buka Office Suite → Docs → Pustaka Template → pilih template/isi variabel → buat dokumen → sunting dan unduh.
- **Template bawaan:** BRD, FSD, notulen rapat, laporan mingguan, checklist UAT, surat tugas sederhana.
- **Input/output:** placeholder `{{nama}}`; variabel wajib ditandai bila kosong, konten disanitasi sebelum dimasukkan editor. Label panel tersedia dalam ID/EN; isi enam contoh tetap Bahasa Indonesia.
- **Kasus tepi:** nilai variabel di-escape; file import dibatasi 2 MB, versi/skema dan duplikat ID divalidasi.
- **Mode:** lokal.
- **Penyimpanan:** template pengguna `fwt.document-templates.v1`, ikut backup lokal.
- **Ekspor:** hasil memakai ekspor DOCX yang ada, Markdown dan PDF melalui dialog cetak browser.
- **Tes:** unit placeholder/sanitasi/validasi template dan browser generate/edit/unduh/restore.
- **Kriteria selesai:** [x] enam template dan form placeholder; [x] sanitasi/validasi; [x] versi, import/export JSON; [x] DOCX/MD/print-to-PDF; [x] storage ikut backup; [x] unit dan browser smoke; [ ] clean install dan manual simpan-PDF.
