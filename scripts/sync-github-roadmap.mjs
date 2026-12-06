import { execFileSync } from 'node:child_process';

const repoUrl = execFileSync('git', ['remote', 'get-url', 'origin'], { encoding: 'utf8' }).trim();
const repo = repoUrl.replace(/\.git$/, '').match(/github\.com[:/]([^/]+\/[^/]+)$/)?.[1];
if (!repo) throw new Error(`Tidak dapat membaca owner/repo GitHub dari origin: ${repoUrl}`);

const runGh = (args) => execFileSync('gh', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] }).trim();
const labels = [
  ['enhancement', 'a2eeef', 'Perubahan produk atau kapabilitas baru'],
  ['bug', 'd73a4a', 'Perilaku yang tidak sesuai harapan'],
  ['ux-audit', 'fbca04', 'Temuan audit UX, aksesibilitas, atau alur'],
  ['wave-1', '1d76db', 'Roadmap pengembangan gelombang 1'],
  ['wave-2', '5319e7', 'Roadmap pengembangan gelombang 2'],
  ['wave-3', '0e8a16', 'Roadmap pengembangan gelombang 3'],
  ['documentation', '0075ca', 'Dokumentasi repo dan developer'],
];

for (const [name, color, description] of labels) {
  runGh(['label', 'create', name, '--repo', repo, '--color', color, '--description', description, '--force']);
}

const roadmap = [
  {
    title: 'Tutup audit Fase 1 dan luluskan gerbang Fase 2',
    labels: ['ux-audit', 'bug'],
    body: `## Tujuan\nTutup risiko P0/P1 dan lengkapi bukti audit yang masih terbuka sebelum fitur gelombang dimulai.\n\n## Cakupan\n- Lengkapi protokol fixture kedua, input kosong/salah/batas, cancel, ID/EN, persistence/restore, dan aksesibilitas per alat.\n- Prioritaskan integrasi finansial/dokumen, media, OCR/cloud consent, dan alat yang belum punya alur inti tervalidasi.\n- Catat bukti production build lokal dan tandai secara terpisah tes provider mock vs kredensial deployment nyata.\n- Perbarui docs/AUDIT.md, docs/VERIFICATION.md, dan nilai gate berdasarkan kriteria yang dapat diperiksa.\n\n## Kriteria selesai\n- Semua P0/P1 diperbaiki atau memiliki alasan/mitigasi yang disetujui.\n- Tidak ada klaim uji provider nyata jika yang dijalankan hanya mock.\n- Gate Fase 2 memiliki checklist hasil dan build regresi lulus.`,
  },
  {
    title: 'Wave 1: Lengkapi alur inti alat dokumen dengan error dan batas yang jelas',
    labels: ['wave-1', 'enhancement', 'ux-audit'],
    body: `## Tujuan pengguna\nPengguna pemula dapat menyelesaikan pekerjaan dokumen dari pilih file sampai hasil unduhan, termasuk saat input bermasalah.\n\n## Cakupan awal\n- Tambahkan contoh lokal dan langkah sederhana untuk alat yang belum memilikinya.\n- Validasi format, ukuran, rentang, dan file rusak dengan pesan tindakan yang jelas.\n- Pastikan progres, pembatalan, reset, serta layout mobile berfungsi.\n- Uji output file dengan membuka ulang atau memeriksa signature.\n\n## Kriteria selesai\n- Setiap alat dalam lingkup memiliki smoke production build untuk skenario sukses dan gagal.\n- ID/EN dan akses keyboard diperiksa; perubahan UI dicatat di docs/UI-CHANGELOG.md.\n- Build dan tes regresi lulus.`,
  },
  {
    title: 'Wave 2: Perkuat penyimpanan lokal, migrasi, dan pemulihan data',
    labels: ['wave-2', 'enhancement', 'bug'],
    body: `## Tujuan pengguna\nData lokal tetap dapat dipahami, dicadangkan, dan dipulihkan tanpa kehilangan catatan saat upgrade aplikasi atau berpindah perangkat.\n\n## Cakupan awal\n- Audit skema localStorage/IndexedDB dan migrasi versi.\n- Uji backup/restore pada profil kosong dan profil berisi data sintetis lintas modul.\n- Tangani file backup rusak, versi tidak didukung, quota, dan konflik dengan pesan yang jelas.\n- Dokumentasikan batas data yang tidak dicadangkan.\n\n## Kriteria selesai\n- Tes round-trip backup/restore memverifikasi isi semua modul yang didukung.\n- Migrasi versi lama diuji dan tidak menghapus data tanpa persetujuan.\n- Tidak ada data pribadi dalam fixture/artefak yang dikomit.`,
  },
  {
    title: 'Wave 3: Verifikasi Engineering dan kalkulator klinis dengan sumber dan batas penggunaan',
    labels: ['wave-3', 'enhancement', 'ux-audit'],
    body: `## Tujuan pengguna\nHasil kalkulator tingkat lanjut dapat ditelusuri ke rumus, satuan, asumsi, contoh, dan sumber yang relevan.\n\n## Cakupan awal\n- Inventaris rumus dan asumsi pada Engineering Suite, kalkulator hidrolik, dan seluruh kategori klinis.\n- Cocokkan contoh numerik dengan referensi otoritatif dan review independen yang sesuai bidang.\n- Tampilkan validasi input, satuan, rentang, keterbatasan, dan versi sumber.\n- Sediakan contoh sintetis agar pengguna memahami batas hasil.\n\n## Kriteria selesai\n- Setiap modul dalam lingkup memiliki kasus uji tervalidasi dan sumber yang dicantumkan.\n- Kalkulator klinis mendapat review tenaga ahli sebelum dipromosikan sebagai panduan klinis.\n- Build dan regresi hasil lulus; keterbatasan tidak disamarkan.`,
  },
  {
    title: 'Dokumentasikan dan uji konfigurasi provider pada deployment Render',
    labels: ['documentation', 'bug'],
    body: `## Tujuan\nOperator dapat mengetahui variabel yang diperlukan, memeriksa health, kuota, dan kegagalan provider tanpa membocorkan secret.\n\n## Kriteria selesai\n- Blueprint mencantumkan semua secret opsional yang didukung server.\n- Runbook membedakan uji mock lokal dengan uji provider live.\n- Deployment terkontrol memeriksa key, model/izin, kuota, error, dan consent memakai data sintetis.\n- Log dan laporan tidak menampilkan nilai key atau payload privat.`,
  },
  {
    title: 'Jaga sinkronisasi README, panduan teknis, Wiki, dan changelog',
    labels: ['documentation'],
    body: `## Tujuan\nDokumentasi repo dan Wiki tetap cocok dengan workflow dan implementasi saat ini.\n\n## Kriteria selesai\n- CHANGELOG mencatat riwayat commit dengan versi bila tersedia.\n- Wiki memiliki halaman beranda, inventaris fitur, aturan Git/versi, deploy Render, changelog, dan sidebar.\n- Perubahan workflow/endpoint/env diperbarui pada README dan dokumen teknis.\n- Prosedur sync dapat diulang tanpa menggandakan issue atau entri changelog.`,
  },
];

const existing = JSON.parse(runGh(['issue', 'list', '--repo', repo, '--state', 'all', '--limit', '500', '--json', 'title']));
const titles = new Set(existing.map((issue) => issue.title));
for (const issue of roadmap) {
  if (titles.has(issue.title)) {
    console.log(`Sudah ada, dilewati: ${issue.title}`);
    continue;
  }
  const args = ['issue', 'create', '--repo', repo, '--title', issue.title, '--body', issue.body];
  for (const label of issue.labels) args.push('--label', label);
  console.log(runGh(args));
}
