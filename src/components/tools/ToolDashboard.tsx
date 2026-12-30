import { HeroTitle } from '../layout/HeroTitle';
import { WinterHorizon } from '../layout/WinterScenes';
import { THEME_OPTIONS, THEME_OPTIONS_EN } from '../layout/themeOptions';
import { CardTrim, SeasonalScene } from '../layout/SeasonalArt';
import { useDirectoryLabel } from '../../i18n/useDirectoryLabel';
import { BackButton } from '../common/BackButton';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Quote, Search, LayoutGrid, List, SlidersHorizontal, MapPinned, Clipboard, Printer, CalendarDays, Calculator, Combine, Crop, Eraser, FileImage, Camera, Link2, HardDrive, Hash, Clock3, ListTodo, Timer, GraduationCap, Shuffle, BookOpenCheck, CircleDot,
  FileSearch, FileSignature, Files, FileText, Film, Gamepad2, Image, Images, KeyRound, Minimize2, ScanLine,
  PanelsTopLeft, QrCode, ScanText, Scissors, Shield, Sparkles, Table2, Wrench, Wallet, Receipt, Star, X, Command,
  Video, type LucideIcon,
} from 'lucide-react';
import { CategoryArt, type Category } from './CategoryArt';
import type { ToolId } from '../../types';
import type { SeasonalTheme } from '../layout/SeasonalEffects';
import { FolderBuddy } from '../layout/FolderBuddy';
import SeasonalAsciiBackdrop, { BackdropPlaybackButton, ChristmasHeroBackdrop } from '../layout/SeasonalAsciiBackdrop';
import { themeQuotes } from '../../data/theme-quotes';
import { PROFESSION_OPTIONS, rankToolMatch, readToolIds, toolMatchesProfession } from '../../utils/dashboard-preferences.mjs';
import { resolveToolIntent, type ToolIntent } from '../../utils/tool-intent';
import { useLanguage } from '../../i18n/LanguageContext';
import { groupCatalogEN, toolCatalogEN } from '../../i18n/catalog.en';
interface ToolItem {
  id: ToolId;
  title: string;
  description: string;
  group: Category;
}

interface ToolDashboardProps {
  search: string;
  setSearch: (value: string) => void;
  compact: boolean;
  onCompactChange: (value: boolean) => void;
  onSelectTool: (id: ToolId, intent?: ToolIntent) => void;
  activeGroup: string | null;
  onActiveGroupChange: (group: string | null) => void;
  seasonalTheme: SeasonalTheme;
  previewTheme: SeasonalTheme | null;
  onPreviewTheme: (theme: SeasonalTheme | null) => void;
}

const TOOLS: ToolItem[] = [
  { id: 'background-remover', title: 'Hapus latar foto', description: 'Hapus latar gratis di perangkat tanpa kredit API.', group: 'Gambar' },
  { id: 'bulk-ocr', title: 'Ambil teks dari gambar', description: 'Ekstrak teks dari foto struk atau dokumen dengan OCR.', group: 'Gambar' },
  { id: 'merge', title: 'Gabungkan PDF', description: 'Satukan beberapa PDF menjadi satu file.', group: 'PDF' },
  { id: 'split', title: 'Pisahkan PDF', description: 'Pilih halaman yang ingin dipisah atau ekstrak semuanya.', group: 'PDF' },
  { id: 'organize', title: 'Atur halaman PDF', description: 'Ubah urutan, putar, atau hapus halaman.', group: 'PDF' },
  { id: 'crop', title: 'Potong PDF', description: 'Atur batas halaman dan simpan hasilnya.', group: 'PDF' },
  { id: 'compress', title: 'Kompres PDF', description: 'Kurangi ukuran file PDF.', group: 'PDF' },
  { id: 'sign', title: 'Tanda tangan PDF', description: 'Tambahkan tanda tangan atau stempel.', group: 'PDF' },
  { id: 'img2pdf', title: 'Gambar ke PDF', description: 'Gabungkan gambar menjadi satu PDF.', group: 'PDF' },
  { id: 'pdf2img', title: 'PDF ke gambar', description: 'Ubah halaman PDF menjadi gambar.', group: 'PDF' },
  { id: 'convert-documents', title: 'Konversi dokumen', description: 'Ubah PDF, Word, Excel, PowerPoint, atau gambar.', group: 'Dokumen' },
  { id: 'ocr', title: 'Ekstrak teks dari PDF', description: 'Ambil teks dari PDF atau gambar hasil scan.', group: 'Dokumen' },
  { id: 'watermark', title: 'Watermark PDF', description: 'Tambahkan watermark atau nomor halaman.', group: 'PDF' },
  { id: 'protect', title: 'Sensor atau buka PDF', description: 'Tutup informasi sensitif atau buka proteksi PDF.', group: 'PDF' },
  { id: 'document-scanner', title: 'Document Scanner', description: 'Pindai foto, luruskan halaman, dan simpan jadi PDF.', group: 'PDF' },
  { id: 'image-optimizer', title: 'Kompres gambar', description: 'Ubah ukuran, format, atau tambahkan watermark.', group: 'Gambar' },
  { id: 'spreadsheet', title: 'Gabungkan Excel atau CSV', description: 'Gabungkan tabel dan hapus baris duplikat.', group: 'Dokumen' },
  { id: 'code-generator', title: 'Buat QR atau barcode', description: 'Buat kode dari teks atau tabel.', group: 'Dokumen' },
  { id: 'mail-merge', title: 'Buat dokumen massal', description: 'Isi template Word dari data Excel atau CSV.', group: 'Dokumen' },
  { id: 'office-suite', title: 'Office Suite', description: 'Buat dokumen, spreadsheet, dan presentasi.', group: 'Office Suite' },
  { id: 'ai-research-studio', title: 'AI Research Studio', description: 'Cari jawaban bersitasi, rangkum, buat flashcard, mindmap, dan draft slide dari PDF.', group: 'Office Suite' },
  { id: 'media', title: 'Kompres audio atau video', description: 'Kompres, potong, atau ekstrak audio dari video.', group: 'Media' },
  { id: 'calculator', title: 'Kalkulator ilmiah', description: 'Hitung dengan fungsi ilmiah dan riwayat.', group: 'Lainnya' },
  { id: 'games', title: 'Permainan', description: 'Game lokal, multiplayer, dan koleksi game web dalam satu tempat.', group: 'Lainnya' },
  { id: 'live-clipboard', title: 'Universal Clipboard & Live Drop', description: 'Kirim teks dan gambar terenkripsi antarperangkat.', group: 'Lainnya' },
  { id: 'photobox', title: 'Photobox', description: 'Ambil foto, pilih grid retro, dan unduh kolase.', group: 'Lainnya' },
  { id: 'video-room', title: 'Ruang Video', description: 'Rapat lewat tautan, bagikan layar, dan rekam di perangkat.', group: 'Lainnya' },
  { id: 'link-shortener', title: 'Pemendek Link', description: 'Buat link ringkas dengan akhiran yang bisa kamu pilih.', group: 'Lainnya' },
  { id: 'site-backup', title: 'Backup lokal', description: 'Unduh dan pulihkan data situs melalui file backup di perangkatmu.', group: 'Lainnya' },
  { id: 'password-generator', title: 'Pembuat Password', description: 'Buat password acak yang aman langsung di perangkatmu.', group: 'Lainnya' },
  { id: 'age-calculator', title: 'Kalkulator Usia', description: 'Hitung usia, jumlah hari, dan ulang tahun berikutnya.', group: 'Lainnya' },
  { id: 'terbilang', title: 'Terbilang', description: 'Ubah angka menjadi kata Bahasa Indonesia, termasuk nominal dan desimal.', group: 'Lainnya' },
  { id: 'dev-utilities', title: 'Timestamp, UUID & Cron', description: 'Ubah waktu, buat UUID, dan pahami jadwal cron.', group: 'Engineering' },
  { id: 'world-clock', title: 'Jam Dunia & Zona Waktu', description: 'Bandingkan jam kota dan ubah waktu rapat lintas zona.', group: 'Lainnya' },
  { id: 'todo-habits', title: 'To-do & Habit Tracker', description: 'Catat tugas, kebiasaan harian, dan streak secara lokal.', group: 'Lainnya' },
  { id: 'smart-mailing', title: 'Smart Mailing — Cetak Alamat Surat', description: 'Kelola alamat pengirim dan penerima, atur template amplop atau label, lalu cetak banyak surat dalam satu PDF.', group: 'Lainnya' },
  { id: 'itinerary', title: 'Itinerary Perjalanan', description: 'Susun jadwal liburan harian, cek bentrok, buka rute dan pantau anggaran.', group: 'Lainnya' },
  { id: 'quick-notes', title: 'Catatan Cepat', description: 'Tulis, cari, beri tag, sematkan, dan ekspor catatan Markdown lokal.', group: 'Lainnya' },
  { id: 'timer-stopwatch', title: 'Timer & Stopwatch', description: 'Atur hitung mundur atau stopwatch lokal yang akurat di tab latar.', group: 'Lainnya' },
  { id: 'date-workday', title: 'Kalkulator Tanggal & Hari Kerja', description: 'Hitung selisih tanggal dan hari kerja dengan aturan akhir pekan/libur.', group: 'Lainnya' },
  { id: 'education-groups', title: 'Pengacak Kelompok & Undian', description: 'Bagi peserta secara acak dan seimbang; ulangi hasil dengan seed.', group: 'Pendidikan' },
  { id: 'study-cards', title: 'Kartu Belajar & Kuis', description: 'Buat kartu tanya-jawab, pelajari, dan uji ingatan dengan kuis.', group: 'Pendidikan' },
  { id: 'spin-wheel', title: 'Spin Wheel · Roda Pilihan', description: 'Putar roda acak untuk memilih nama, menu, atau giliran.', group: 'Lainnya' },
  { id: 'invoice-receipt', title: 'Invoice & Kwitansi', description: 'Buat invoice, hitung diskon dan pajak, lalu unduh PDF A4.', group: 'Keuangan' },
  { id: 'engineering-data', title: 'Grafik Data', description: 'Ubah file tabel jadi grafik yang mudah dibaca.', group: 'Engineering' },
  { id: 'engineering-math', title: 'Kalkulator Rumus', description: 'Hitung grafik dan persamaan dengan contoh siap pakai.', group: 'Engineering' },
  { id: 'engineering-units', title: 'Konversi Satuan', description: 'Samakan satuan suhu, energi, tekanan, dan lainnya.', group: 'Engineering' },
  { id: 'engineering-code', title: 'Bantu Kode & Data', description: 'Rapikan JSON, bandingkan teks, dan ubah format data.', group: 'Engineering' },
  { id: 'engineering-diagrams', title: 'Buat Diagram', description: 'Mulai dari template lalu sesuaikan diagram.', group: 'Engineering' },
  { id: 'engineering-cad', title: 'Lihat Model 3D / CAD', description: 'Seret file model ke sini untuk melihatnya.', group: 'Engineering' },
  { id: 'engineering-lubrication', title: 'Pelumas', description: 'Cari perkiraan pelumas yang cocok untuk suhu kerja.', group: 'Engineering' },
  { id: 'engineering-fluid', title: 'Aliran & Hidrolik', description: 'Coba hitung aliran pipa atau ukuran silinder.', group: 'Engineering' },
  { id: 'engineering-thermal', title: 'Panas & Pendingin', description: 'Perkirakan kebutuhan panas dan pendinginan.', group: 'Engineering' },
  { id: 'engineering-structures', title: 'Balok & Roda Gigi', description: 'Lihat perkiraan beban balok dan ukuran transmisi.', group: 'Engineering' },
  { id: 'engineering-motors', title: 'Motor & Listrik', description: 'Perkirakan kebutuhan daya motor dan listrik.', group: 'Engineering' },
  { id: 'engineering-instrumentation', title: 'Sensor & Elektronika', description: 'Bantu baca sinyal sensor dan hitung rangkaian dasar.', group: 'Engineering' },
  { id: 'engineering-concrete', title: 'Beton & Besi', description: 'Bantu perkiraan campuran beton dan berat besi.', group: 'Engineering' },
  { id: 'engineering-hydraulic', title: 'Kalkulator Hidrolik', description: 'Hitung silinder, pipa, akumulator, dan kebutuhan mesin press.', group: 'Engineering' },
  { id: 'engineering-workbook', title: 'Buka Excel & Buat Grafik', description: 'Baca semua sheet dan buat grafik dari file Excel.', group: 'Engineering' },
  { id: 'clinical-calculator', title: 'Kalkulator Klinis & Kebidanan', description: 'Hitung parameter klinis dasar dan kebidanan secara lokal.', group: 'Kesehatan' },
  { id: 'ilogbook-health', title: 'iLogbook · Catatan & Isian', description: 'Susun draf dari catatan atau Excel dan salin isian ke iLogbook langsung dari browser.', group: 'Kesehatan' },
  { id: 'menstrual-tracker', title: 'Pelacak Siklus Menstruasi', description: 'Catat gejala dan ganti pembalut, lihat kalender siklus, dan dapatkan dukungan AI.', group: 'Kesehatan' },
  { id: 'finance-personal', title: 'Keuangan Pribadi', description: 'Atur rekening, pengeluaran, investasi, utang, dan laporan pribadi.', group: 'Keuangan' },
  { id: 'finance-business', title: 'Keuangan Perusahaan', description: 'Catat pemasukan, biaya, aset, utang, jurnal, dan laporan usaha.', group: 'Keuangan' },
  { id: 'split-bill', title: 'Bagi Tagihan', description: 'Bagi bon per item, hitung pajak dan tip, lalu bagikan rincian tiap orang.', group: 'Keuangan' },
];

const professionLabels: Record<string, [string, string]> = {
  teacher: ['Guru / dosen', 'Teacher / lecturer'],
  student: ['Mahasiswa', 'Student'],
  health: ['Tenaga kesehatan', 'Healthcare worker'],
  'business-it': ['Analis bisnis / IT', 'Business / IT analyst'],
  'admin-hr': ['Administrasi / HR', 'Administration / HR'],
  'finance-sme': ['Keuangan / UMKM', 'Finance / small business'],
  creator: ['Kreator', 'Creator'],
  engineer: ['Teknisi / engineer', 'Technician / engineer'],
  other: ['Lainnya', 'Other'],
};

const GROUPS: Category[] = [
  'Gambar', 'PDF', 'Dokumen', 'Office Suite', 'Media',
  'Lainnya', 'Engineering', 'Kesehatan', 'Keuangan', 'Pendidikan',
];
const categories = GROUPS.map(name => ({ name, tools: TOOLS.filter(tool => tool.group === name) }));
const toolsById = new Map<string, ToolItem>(TOOLS.map(tool => [tool.id, tool]));

export function ToolGuide({ toolId }: { toolId: ToolId }) {
  const { language } = useLanguage();
  const [open, setOpen] = useState(false);
  const [sections, setSections] = useState<HTMLElement[]>([]);
  useEffect(() => {
    const panel = document.querySelector('.tool-content');
    if (!open || !panel) return;
    const collect = () => setSections(Array.from(panel.querySelectorAll<HTMLElement>('h2,h3'))
      .filter(node => node.offsetWidth && node.innerText.trim() && !node.closest('dialog,[role=dialog],aside,details:not([open])')).slice(0, 12));
    collect();
    const observer = new MutationObserver(collect);
    observer.observe(panel, { childList: true, subtree: true, characterData: true });
    return () => observer.disconnect();
  }, [open]);
  const tool = toolsById.get(toolId);
  if (!tool) return null;
  const en = language === 'en';
  const copy = en ? toolCatalogEN[toolId] ?? tool : tool;
  const group = en ? groupCatalogEN[tool.group].name : tool.group;
  return <>
    <button type="button" aria-expanded={open} aria-controls="tool-guide" className="guide-toggle" onClick={() => setOpen(!open)}>
      <CategoryArt category={tool.group}/><span>{group}</span>{en ? 'Guide' : 'Panduan'}
    </button>
    <aside id="tool-guide" hidden={!open}>
      <strong>{copy.title}</strong><p>{copy.description}</p>
      {sections.length > 1 && <nav aria-label={en ? 'Jump to section' : 'Lompat ke bagian'}>
        {sections.map((node,i) => <button type="button" key={i} onClick={() => {
          if (!node.isConnected) return;
          setOpen(false);
          node.tabIndex = -1;
          node.focus({preventScroll:true});
          node.scrollIntoView({block:'center'});
        }}>{node.innerText}</button>)}
      </nav>}
    </aside>
  </>;
}

function toolsFor(ids: string[]) {
  return ids.map(id => toolsById.get(id)).filter((tool): tool is ToolItem => !!tool);
}

const seasonalCopy: Record<Exclude<SeasonalTheme, 'default'>, { name: string; eyebrow: string; title: string; accent: string; message: string; stickers: string[] }> = {
  christmas: { name: 'Natal', eyebrow: 'SEASON OF GIVING · WINTER MAGIC', title: 'Selamat Natal,', accent: 'beresin file dengan hangat.', message: 'Semoga setiap dokumen rapi dan setiap momen terasa lebih istimewa.', stickers: [] },
  newyear: { name: 'Tahun Baru 2027', eyebrow: '✦ A FRESH START · A BRIGHTER YEAR ✦', title: 'Hello,', accent: '2027!', message: 'Awali tahun baru dengan ide segar dan semua pekerjaan yang lebih tertata.', stickers: ['🎆', '🥂', '✨', '🎊', '⭐', '🕛'] },
  islamic: { name: 'Isra Mikraj', eyebrow: '☾ MALAM PENUH CAHAYA · ISRA MIKRAJ ☾', title: 'Selamat memperingati', accent: 'Isra Mikraj.', message: 'Semoga hari ini membawa ketenangan, inspirasi, dan kebaikan.', stickers: ['☾', '🕌', '✨', '⭐', '☪', '🌙'] },
  ramadan: { name: 'Awal Puasa Ramadan', eyebrow: '☾ RAMADAN · BULAN PENUH BERKAH ☾', title: 'Marhaban ya Ramadan,', accent: 'sambut dengan hati lapang.', message: 'Semoga ibadah, kesabaran, dan kebaikan bertumbuh sepanjang bulan suci.', stickers: ['☾', '🏮', '✨', '🕌', '🌙', '⭐'] },
  imlek: { name: 'Imlek 2578', eyebrow: '福 · TAHUN BARU IMLEK · 福', title: 'Gong Xi Fa Cai,', accent: 'semoga penuh berkah.', message: 'Sambut tahun baru dengan keberuntungan, kebersamaan, dan semangat baru.', stickers: ['🏮', '🧧', '🐉', '✨', '🍊', '福'] },
  nyepi: { name: 'Nyepi 1949 Saka', eyebrow: 'HARI SUCI NYEPI · TAHUN BARU SAKA', title: 'Hening sejenak,', accent: 'menyambut terang.', message: 'Semoga keheningan membawa kedamaian dan awal yang lebih jernih.', stickers: ['☁️', '🌙', '🕊️', '🌿', '✨', '🪷'] },
  eid: { name: 'Hari Raya', eyebrow: 'TAKABALALLAHU MINNA WA MINKUM', title: 'Selamat Hari Raya,', accent: 'mohon maaf lahir batin.', message: 'Rayakan kebersamaan dan simpan momen baik bersama orang tersayang.', stickers: ['🌙', '🕌', '✨', '🌿', '⭐', '🤍'] },
  christian: { name: 'Paskah', eyebrow: 'HOPE · RENEWAL · EASTER SEASON', title: 'Hari penuh harapan,', accent: 'sambut awal yang baru.', message: 'Semoga damai, kasih, dan harapan menyertai setiap langkah.', stickers: ['✝️', '🕊️', '🌷', '✨', '🤍', '🌿'] },
  labour: { name: 'Hari Buruh', eyebrow: '1 MEI · HARI BURUH INTERNASIONAL', title: 'Rayakan karya,', accent: 'hargai setiap upaya.', message: 'Untuk semua tangan yang bekerja dan ide yang membuat perubahan.', stickers: ['✊', '⚙️', '🛠️', '✦', '📣', '⭐'] },
  buddhist: { name: 'Waisak 2571 BE', eyebrow: 'DAMAI · WELAS ASIH · KEBIJAKSANAAN', title: 'Selamat Hari Waisak,', accent: 'semoga damai menyertai.', message: 'Semoga cinta kasih dan kebijaksanaan tumbuh dalam keseharian.', stickers: ['🪷', '☸️', '🕯️', '✨', '🌼', '☀️'] },
  'mothers-day': { name: 'Hari Ibu', eyebrow: '22 DESEMBER', title: 'Cinta dalam', accent: 'Hal-Hal Kecil', message: 'Bu, hari ini gantian aku yang tanya. Gimana harimu?', stickers: [] },
  national: { name: 'Indonesia', eyebrow: 'BERSATU · BERDAULAT · INDONESIA', title: 'Merah putih di hati,', accent: 'bangga jadi Indonesia.', message: 'Mari rawat semangat persatuan dan terus berkarya untuk negeri.', stickers: ['🇮🇩', '⭐', '🕊️', '🔴', '⚪', '✨'] },
};

function getQuoteSource(source: string, language: 'id' | 'en') {
  if (language === 'id') return source;
  const translations: Record<string, string> = {
    'Amsal': 'Proverbs', 'Pengkhotbah': 'Ecclesiastes', 'Galatia': 'Galatians', 'Kolose': 'Colossians',
    'Wahyu': 'Revelation', 'Ratapan': 'Lamentations', 'Lukas': 'Luke', 'Yohanes': 'John',
    'Yesaya': 'Isaiah', 'Roma': 'Romans', 'Kisah Para Rasul': 'Acts', 'Korintus': 'Corinthians',
  };
  let result = source.replace(/Kisah Para Rasul|Pengkhotbah|Galatia|Kolose|Wahyu|Ratapan|Lukas|Yohanes|Yesaya|Amsal|Roma|Korintus/g, (book) => translations[book]);
  result = result.replace(/^QS\.\s*/, 'Qur’an, Surah ').replace('Al-Insyirah', 'Ash-Sharh');
  result = result.replace(/^UUD 1945/, '1945 Constitution of Indonesia').replace(/\bPasal\b/g, 'Article').replace(/\bayat\b/g, 'paragraph').replace(/\bdisahkan\b/g, 'ratified').replace(/\bamendemen\b/g, 'amended').replace(/\bPembukaan\b/g, 'Preamble').replace(/\bterjemahan\b/g, 'translated by').replace(/\bpidato\b/g, 'speech').replace(/\bdikutip dalam\b/g, 'quoted in');
  return result;
}

const seasonalCopyEN: Partial<Record<SeasonalTheme, { name: string; eyebrow: string; title: string; accent: string; message: string }>> = {
  christmas: { name: 'Christmas', eyebrow: 'SEASON OF GIVING · WINTER MAGIC', title: 'Merry Christmas,', accent: 'make file work feel warm.', message: 'May every document be tidy and every moment feel a little more special.' },
  newyear: { name: 'New Year 2027', eyebrow: '✦ A FRESH START · A BRIGHTER YEAR ✦', title: 'Hello,', accent: '2027!', message: 'Start the new year with fresh ideas and more organized work.' },
  islamic: { name: 'Isra Mi’raj', eyebrow: '☾ A NIGHT FULL OF LIGHT · ISRA MI’RAJ ☾', title: 'Remembering', accent: 'Isra Mi’raj.', message: 'May this day bring calm, inspiration, and goodness.' },
  ramadan: { name: 'Ramadan', eyebrow: '☾ RAMADAN · A MONTH OF BLESSINGS ☾', title: 'Welcome, Ramadan,', accent: 'with an open heart.', message: 'May devotion, patience, and kindness grow throughout this holy month.' },
  imlek: { name: 'Lunar New Year 2578', eyebrow: '福 · LUNAR NEW YEAR · 福', title: 'Gong Xi Fa Cai,', accent: 'wishing you blessings.', message: 'Welcome the new year with good fortune, togetherness, and renewed energy.' },
  nyepi: { name: 'Nyepi 1949 Saka', eyebrow: 'NYEPI · SAKA NEW YEAR', title: 'Pause in silence,', accent: 'welcome the light.', message: 'May quiet bring peace and a clearer beginning.' },
  eid: { name: 'Eid', eyebrow: 'TAQABBALALLAHU MINNA WA MINKUM', title: 'Happy Eid,', accent: 'wishing you peace and joy.', message: 'Celebrate togetherness and keep good moments with the people you love.' },
  christian: { name: 'Easter season', eyebrow: 'HOPE · RENEWAL · EASTER SEASON', title: 'A day of hope,', accent: 'welcome a new beginning.', message: 'May peace, love, and hope accompany every step.' },
  labour: { name: 'International Workers’ Day', eyebrow: 'MAY 1 · INTERNATIONAL WORKERS’ DAY', title: 'Celebrate the work,', accent: 'honor every effort.', message: 'For every working hand and every idea that brings change.' },
  buddhist: { name: 'Vesak 2571 BE', eyebrow: 'PEACE · COMPASSION · WISDOM', title: 'Happy Vesak,', accent: 'may peace be with you.', message: 'May loving-kindness and wisdom grow in everyday life.' },
  'mothers-day': { name: 'Mother’s Day', eyebrow: 'DECEMBER 22', title: 'Love in the', accent: 'Little Things', message: 'Mom, it’s my turn to ask. How was your day?' },
  national: { name: 'Indonesia', eyebrow: 'UNITED · SOVEREIGN · INDONESIA', title: 'Red and white in our hearts,', accent: 'proud to be Indonesian.', message: 'Let’s care for our unity and keep creating for our country.' },
};

const TOOL_ICONS: Partial<Record<ToolId, LucideIcon>> = {
  'video-room': Video,
  'background-remover': Eraser, 'bulk-ocr': ScanText, merge: Combine, split: Scissors,
  organize: PanelsTopLeft, crop: Crop, compress: Minimize2, sign: FileSignature,
  img2pdf: Images, pdf2img: FileImage, 'convert-documents': Files, ocr: FileSearch,
  watermark: Sparkles, protect: Shield, 'image-optimizer': Image, spreadsheet: Table2,
  'code-generator': QrCode, 'mail-merge': Files, media: Film, calculator: Calculator, games: Gamepad2, 'live-clipboard': Clipboard, 'engineering-suite': Wrench,
  'office-suite': PanelsTopLeft,
  'ai-research-studio': Sparkles,
  'document-scanner': ScanLine,
  'engineering-data': Table2, 'engineering-math': Calculator, 'engineering-units': Wrench,
  'engineering-code': QrCode, 'engineering-diagrams': PanelsTopLeft, 'engineering-cad': FileImage,
  'engineering-lubrication': Sparkles, 'engineering-fluid': Minimize2, 'engineering-thermal': Image,
  'engineering-structures': Files, 'engineering-motors': Shield, 'engineering-instrumentation': ScanText,
  'engineering-concrete': Crop,
  'engineering-hydraulic': Minimize2, 'engineering-workbook': Table2,
  'clinical-calculator': Shield,
  'ilogbook-health': FileText,
  'menstrual-tracker': CalendarDays,
  finance: Wallet,
  'finance-personal': Wallet,
  'finance-business': Wallet,
  itinerary: MapPinned, 'split-bill': Receipt, 'invoice-receipt': Receipt, photobox: Camera, 'link-shortener': Link2, 'site-backup': HardDrive, 'password-generator': KeyRound, 'age-calculator': CalendarDays, terbilang: Hash, 'dev-utilities': Clock3, 'world-clock': Clock3, 'todo-habits': ListTodo, 'smart-mailing': Printer, 'quick-notes': FileText, 'timer-stopwatch': Timer, 'date-workday': CalendarDays, 'education-groups': Shuffle, 'study-cards': BookOpenCheck, 'spin-wheel': CircleDot,
};

const legacyGameIds = ['embed-arcade', 'multiplayer-games'];

function readDashboardToolIds(storageKey: string, validIds: string[], limit = Infinity) {
  const stored = readToolIds(localStorage.getItem(storageKey), [...validIds, ...legacyGameIds]);
  return [...new Set(stored.map(id => legacyGameIds.includes(id) ? 'games' : id))].slice(0, limit);
}

function JasmineSprig({ className }: { className: string }) {
  return (
    <svg aria-hidden="true" className={className} viewBox="0 0 180 180" fill="none" stroke="currentColor" strokeWidth="1.5">
      <path d="M-3 176Q37 117 46 69M2 166Q48 101 118 114M21 138Q29 82 8 52" />
      <g fill="currentColor" fillOpacity=".38">
        <path d="M31 117Q41 72 11 69Q7 94 31 117M40 101Q78 97 81 70Q53 70 40 101M54 124Q78 80 101 89Q90 116 54 124M39 130Q63 166 103 147Q84 124 39 130" />
        {[0, 72, 144, 216, 288].map(angle => (
          <path key={angle} transform={`rotate(${angle} 48 47)`} d="M48 47C21 22 52 3 59 13Q68 32 48 47Z" />
        ))}
        <circle cx="48" cy="47" r="5" fillOpacity="1" />
        <path d="M118 114C134 91 159 102 158 112Q146 129 118 114Z" />
      </g>
    </svg>
  );
}

function searchTools(query: string, recent: string[], intent?: ToolIntent) {
  const recency = (id: ToolId) => {
    const position = recent.indexOf(id);
    return position === -1 ? recent.length : position;
  };
  return TOOLS.map((tool) => {
    const english = toolCatalogEN[tool.id];
    const score = rankToolMatch(`${tool.title} ${english.title}`, `${tool.description} ${english.description}`, `${tool.group} ${groupCatalogEN[tool.group].name}`, query);
    return { tool, score, intended: tool.id === intent?.toolId };
  }).filter(({ score, intended }) => score > 0 || intended)
    .sort((a, b) => Number(b.intended) - Number(a.intended) || b.score - a.score || recency(a.tool.id) - recency(b.tool.id))
    .map(({ tool }) => tool);
}

export function ToolDashboard({ search, setSearch, compact, onCompactChange, onSelectTool, activeGroup, onActiveGroupChange, seasonalTheme, previewTheme, onPreviewTheme }: ToolDashboardProps) {
  const { language, t } = useLanguage();
  const [quoteIndex, setQuoteIndex] = useState(() => Math.floor(Math.random() * themeQuotes.default.length));
  const quotes = themeQuotes[seasonalTheme];
  useEffect(() => { setQuoteIndex(Math.floor(Math.random() * quotes.length)); }, [seasonalTheme, quotes.length]);
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    if (seasonalTheme !== 'mothers-day' || paused) return;
    const timer = window.setTimeout(() => setQuoteIndex(index => (index + 1) % quotes.length), 12000);
    return () => window.clearTimeout(timer);
  }, [seasonalTheme, paused, quotes.length, quoteIndex]);
  const quote = quotes[quoteIndex % quotes.length];
  const copyFor = (theme: Exclude<SeasonalTheme, 'default'>) => language === 'en' ? { ...seasonalCopy[theme], ...seasonalCopyEN[theme] } : seasonalCopy[theme];
  const standard = seasonalTheme === 'default';
  const en = language === 'en';
  const validToolIds = useMemo(() => TOOLS.map((tool) => tool.id), []);
  const [favorites, setFavorites] = useState<string[]>(() => readDashboardToolIds('fwt.favorites.v1', validToolIds));
  const [recent, setRecent] = useState<string[]>(() => readDashboardToolIds('fwt.recent.v1', validToolIds, 8));
  const [profession, setProfession] = useState(() => { try { const saved = JSON.parse(localStorage.getItem('fwt.profession.v1') ?? 'null'); return PROFESSION_OPTIONS.includes(saved) ? saved : ''; } catch { return ''; } });
  function chooseProfession(next: string) {
    setProfession(next);
    try {
      if (next) localStorage.setItem('fwt.profession.v1', JSON.stringify(next));
      else localStorage.removeItem('fwt.profession.v1');
    } catch { /* The selection still works for this session. */ }
  }
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [paletteQuery, setPaletteQuery] = useState('');
  const [paletteIndex, setPaletteIndex] = useState(0);
  const paletteInput = useRef<HTMLInputElement>(null);
  const closePaletteButton = useRef<HTMLButtonElement>(null);
  const query = search.trim().toLocaleLowerCase(language === 'id' ? 'id' : 'en');
  const searchIntent = useMemo(() => resolveToolIntent(query), [query]);
  const filteredTools = useMemo(() => query ? searchTools(query, recent, searchIntent) : TOOLS, [query, recent, searchIntent]);
  const home = !query && !activeGroup;
  const categoryName = (name: Category) => en ? groupCatalogEN[name].name : name;
  const selected = categories.find(category => category.name === activeGroup);
  const visibleTools = query ? filteredTools
    : activeGroup === 'recent' ? toolsFor(recent)
    : activeGroup === 'favorites' ? toolsFor(favorites)
    : selected?.tools ?? TOOLS;
  const toolSections = !query && activeGroup === 'all'
    ? categories.map(group => ({ heading: categoryName(group.name), tools: group.tools }))
    : [{ heading: '', tools: visibleTools }];
  const orderedCategories = profession
    ? [...categories].sort((a, b) => Number(toolMatchesProfession(b.tools[0], profession)) - Number(toolMatchesProfession(a.tools[0], profession)))
    : categories;
  const paletteIntent = useMemo(() => resolveToolIntent(paletteQuery), [paletteQuery]);
  const paletteResults = useMemo(() => searchTools(paletteQuery, recent, paletteIntent), [paletteQuery, recent, paletteIntent]);
  const rememberTool = (id: ToolId, intent?: ToolIntent) => {
    const next = [id, ...recent.filter((item) => item !== id)].slice(0, 8);
    setRecent(next);
    try { localStorage.setItem('fwt.recent.v1', JSON.stringify(next)); } catch { /* The selection still works for this session. */ }
    onSelectTool(id, intent?.toolId === id ? intent : undefined);
  };
  const toggleFavorite = (id: ToolId) => {
    const next = favorites.includes(id) ? favorites.filter((item) => item !== id) : [id, ...favorites];
    setFavorites(next); localStorage.setItem('fwt.favorites.v1', JSON.stringify(next));
  };
  const paletteTrigger = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (paletteOpen) paletteInput.current?.focus();
    else paletteTrigger.current?.focus();
  }, [paletteOpen]);
  const openPalette = (value = '') => {
    if (!paletteInput.current) paletteTrigger.current = document.activeElement as HTMLElement;
    setPaletteQuery(value); setPaletteIndex(0); setPaletteOpen(true);
  };
  useEffect(() => {
    if (!paletteOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); setPaletteOpen(false); return; }
      if (event.key === 'Tab') {
        event.preventDefault();
        if (document.activeElement === paletteInput.current) closePaletteButton.current?.focus();
        else paletteInput.current?.focus();
        return;
      }
      if (event.target !== paletteInput.current || event.isComposing) return;
      if (event.key === 'ArrowDown') { event.preventDefault(); setPaletteIndex((index) => Math.min(index + 1, Math.max(0, Math.min(12, paletteResults.length) - 1))); }
      else if (event.key === 'ArrowUp') { event.preventDefault(); setPaletteIndex((index) => Math.max(index - 1, 0)); }
      else if (event.key === 'Enter' && paletteResults[paletteIndex]) { event.preventDefault(); rememberTool(paletteResults[paletteIndex].id, paletteIntent); setPaletteOpen(false); }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [paletteOpen, paletteIndex, paletteResults, paletteIntent]);
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => { if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); openPalette(); } };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const categoryLabel = en ? 'Categories' : 'Kategori';
  const recentLabel = en ? 'Recent' : 'Terakhir';
  const heading = useDirectoryLabel(activeGroup, query);
  function filterBy(id: string | null) {
    setSearch('');
    setSettingsOpen(false);
    onActiveGroupChange(id);
    const target = id ? 'directory-back' : 'category-' + activeGroup;
    requestAnimationFrame(() => {
      const control = document.getElementById(target) ?? document.getElementById('category-heading');
      control?.focus({ preventScroll: true });
      control?.scrollIntoView({ block: 'nearest' });
    });
  }
  useEffect(() => {
    if (paletteOpen) document.getElementById(`palette-${paletteResults[paletteIndex]?.id}`)?.scrollIntoView({ block: 'nearest' });
  }, [paletteIndex, paletteOpen, paletteResults]);
  const [motionPaused, setMotionPaused] = useState(false);
  const buddy = <FolderBuddy searching={!!query} empty={!!query && !visibleTools.length} theme={seasonalTheme} />;
  const searchField = (
    <div className="directory-search">
      <Search size={20} aria-hidden="true" />
      <input id="directory-query" type="search" aria-label={en ? 'Search tools' : 'Cari alat'} value={search}
        placeholder={t.search} onChange={event => setSearch(event.target.value)} />
      <button type="button" onClick={() => openPalette(search)} aria-label={en ? 'Quick search' : 'Pencarian cepat'}>
        <kbd>{/Mac/.test(navigator.platform) ? '⌘ K' : 'Ctrl K'}</kbd>
      </button>
    </div>
  );

  return (
    <div className="directory">
      {standard ? (
        <header className="directory-banner">
          <div className="desk-sky" aria-hidden="true">
            <svg viewBox="0 0 390 220" fill="none">
              <g className="desk-sun" stroke="#ed9526" strokeWidth="4" strokeLinecap="round">
                {Array.from({length: 12}, (_,i) => <path key={i} d="M308 4v8" transform={`rotate(${i*30} 308 50)`}/>)}
                <circle cx="308" cy="50" r="31" fill="#ffda59"/>
              </g>
              <path className="desk-moon" fill="#ffe28b" d="M320 13a36 36 0 1 0 28 58 38 38 0 0 1-28-58Z"/>
              <path className="sky-cloud" d="M270 104q2-21 26-22c3-30 50-36 59-5q26-4 25 27Z" />
              <path className="sky-cloud" d="M8 148q0-14 18-15c1-29 40-35 46-9q20-8 27 7 16 0 19 17Z"/>
              <path className="sky-route" d="M-24 102C54 102 57 26 18 47S61 128 94 34" stroke="currentColor" strokeWidth="2" strokeDasharray="5 6"/>
              <g className="sky-plane" stroke="#234483" strokeWidth="2.5" strokeLinejoin="round">
                <path d="M66 31 121 20 98 67 88 50 76 54 80 42Z" fill="#78baff"/>
                <path d="M80 42 121 20 86 47 76 54Z" fill="white"/>
              </g>
            </svg>
          </div>
          <HeroTitle title={en ? 'What do you need' : 'Mau kerjakan'} accent={en ? 'today?' : 'apa hari ini?'}/>
          {searchField}
          {buddy}
          <BackdropPlaybackButton paused={motionPaused} onToggle={() => setMotionPaused(value => !value)} />
        </header>
      ) : (
        <header className={`dashboard-hero relative overflow-hidden dashboard-hero-${seasonalTheme} dashboard-hero-seasonal`}>
          {seasonalTheme === 'mothers-day' && (
            <img className="mothers-day-art" src="/seasonal/mothers-day-hero.webp" alt="" width={1672} height={941} fetchPriority="high" />
          )}
          {seasonalTheme === 'newyear' || seasonalTheme === 'mothers-day'
            ? <BackdropPlaybackButton paused={motionPaused} onToggle={() => setMotionPaused(value => !value)} />
            : seasonalTheme !== 'christmas' && <SeasonalAsciiBackdrop theme={seasonalTheme} />}
          <SeasonalScene theme={seasonalTheme} />
          <div className="relative z-10 mx-auto max-w-3xl seasonal-hero-content">
            <HeroTitle className="seasonal-hero-title mt-3 text-4xl font-bold tracking-tight sm:text-5xl"
              title={copyFor(seasonalTheme).title} accent={copyFor(seasonalTheme).accent}/>
            {searchField}
          </div>
          {seasonalTheme !== 'mothers-day' && buddy}
          {seasonalTheme === 'christmas' && <ChristmasHeroBackdrop />}
          {(seasonalTheme === 'christmas' || seasonalTheme === 'newyear') && <WinterHorizon theme={seasonalTheme}/>}
        </header>
      )}
      <div className="directory-toolbar">
        {home ? (
          <>
            <h2 id="category-heading" tabIndex={-1}>{t.categories}</h2>
            <nav aria-label={en ? 'Your tools' : 'Alat kamu'}>
              <button id="category-favorites" type="button" onClick={() => filterBy('favorites')}>
                <Star size={16} aria-hidden="true"/>{t.favorites}
              </button>
              <button id="category-recent" type="button" onClick={() => filterBy('recent')}>
                <Clock3 size={16} aria-hidden="true"/>{recentLabel}
              </button>
            </nav>
          </>
        ) : (
          <>
            <BackButton id="directory-back" onClick={() => filterBy(null)}>
              {categoryLabel}
            </BackButton>
            <h2 role="status">{heading} <small>({visibleTools.length})</small></h2>
          </>
        )}
        <button type="button" aria-label={en ? 'Display settings' : 'Atur tampilan'} aria-expanded={settingsOpen}
          aria-controls="directory-settings" onClick={() => setSettingsOpen(!settingsOpen)}>
          <SlidersHorizontal size={18}/>
        </button>
      </div>
      {settingsOpen && <section id="directory-settings" className="directory-settings" aria-label={en ? 'Display settings' : 'Atur tampilan'}>
        <div>
          <span id="layout-label">{en ? 'Layout' : 'Tampilan'}</span>
          <div className="view-switch" role="group" aria-labelledby="layout-label">
            <button type="button" aria-pressed={!compact} onClick={() => onCompactChange(false)}><LayoutGrid size={16} aria-hidden="true"/>{en ? 'Grid' : 'Kisi'}</button>
            <button type="button" aria-pressed={compact} onClick={() => onCompactChange(true)}><List size={16} aria-hidden="true"/>{en ? 'List' : 'Daftar'}</button>
          </div>
        </div>
        <div className="theme-preview">
          <label htmlFor="preview-theme">{en ? 'Preview theme' : 'Pratinjau tema'}</label>
          <select id="preview-theme" value={previewTheme ?? ''} aria-describedby="preview-note" onChange={event => {
            const option = THEME_OPTIONS.find(item => item.id === event.target.value);
            onPreviewTheme(option?.id ?? null);
          }}>
            <option value="">{en ? 'Use site theme' : 'Ikuti tema situs'}</option>
            {THEME_OPTIONS.map(item => <option key={item.id} value={item.id}>
              {en ? THEME_OPTIONS_EN[item.id].label : item.label}
            </option>)}
          </select>
          <small id="preview-note">{en ? 'Preview resets on reload.' : 'Pratinjau berakhir saat halaman dimuat ulang.'}</small>
        </div>
        <div>
          <div className="profession-label">
            <label htmlFor="directory-profession">{en ? 'Profession' : 'Profesi'}</label>
            {profession && <button type="button" onClick={() => chooseProfession('')}>{en ? 'Clear selection' : 'Hapus pilihan'}</button>}
          </div>
          <select id="directory-profession" aria-describedby="profession-note" value={profession} onChange={event => chooseProfession(event.target.value)}>
            <option value="">{en ? 'All professions' : 'Semua profesi'}</option>
            {PROFESSION_OPTIONS.map(option => <option key={option} value={option}>{professionLabels[option][en ? 1 : 0]}</option>)}
          </select>
          <small id="profession-note">{en ? 'Relevant categories appear first.' : 'Kategori sesuai profesi tampil lebih dulu.'}</small>
        </div>
      </section>}
      {home ? (
        <div className={compact ? 'category-grid compact' : 'category-grid'}>
          {orderedCategories.map(({ name, tools }, index) => (
            <button type="button" className="category-tile" key={name} id={`category-${name}`}
              data-group={name} onClick={() => filterBy(name)}>
              {seasonalTheme === 'mothers-day' && <JasmineSprig className="jasmine jasmine-card" />}
              <CardTrim theme={seasonalTheme} alternate={index % 2 === 1}/>
              <CategoryArt category={name}/>
              <strong>{categoryName(name)}</strong>
              <span>{tools.length} {en ? (tools.length === 1 ? 'tool' : 'tools') : 'alat'}</span>
            </button>
          ))}
        </div>
      ) : visibleTools.length > 0 ? toolSections.map(({ heading, tools }) => (
        <section className="tool-section" key={heading || activeGroup || 'results'}>
          {heading && <h3>{heading}</h3>}
          <div className={`tool-list ${compact ? 'compact' : ''} ${seasonalTheme === 'mothers-day' ? 'auto-rows-fr' : ''}`}>
            {tools.map((tool, index) => {
              const ToolIcon = TOOL_ICONS[tool.id] ?? Files;
              return (
                <div key={tool.id} data-group={tool.group} className="relative h-full">
                  <button
                    type="button"
                    onClick={() => rememberTool(tool.id, searchIntent)}
                    id={`open-${tool.id}`}
                    aria-labelledby={`tool-title-${tool.id}`}
                    aria-describedby={`tool-description-${tool.id}`}
                    className="tool-card relative h-full w-full text-left"
                  >
                    {seasonalTheme === 'mothers-day' && <JasmineSprig className="jasmine jasmine-card" />}
                    <CardTrim theme={seasonalTheme} alternate={index % 2 === 1}/>
                    <ToolIcon className="tool-card-icon" size={70} strokeWidth={1.2} aria-hidden="true" />
                    <span id={`tool-title-${tool.id}`}>{en ? toolCatalogEN[tool.id]?.title ?? tool.title : tool.title}</span>
                    <span id={`tool-description-${tool.id}`}>{en ? toolCatalogEN[tool.id]?.description ?? tool.description : tool.description}</span>
                  </button>
                  <button type="button" aria-label={favorites.includes(tool.id) ? (language === 'en' ? 'Remove from favorites' : 'Hapus dari favorit') : (language === 'en' ? 'Add to favorites' : 'Tambah ke favorit')} aria-describedby={`tool-title-${tool.id}`} aria-pressed={favorites.includes(tool.id)} onClick={() => toggleFavorite(tool.id)} className="favorite-toggle"><Star size={16} fill={favorites.includes(tool.id) ? 'currentColor' : 'none'}/></button>
                </div>
              );
            })}
          </div>
        </section>
      )) : (
        <p className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">{!query && activeGroup === 'favorites' ? t.favoriteEmpty : !query && activeGroup === 'recent' ? (en ? 'Tools you open will appear here.' : 'Alat yang kamu buka akan muncul di sini.') : t.notFound}</p>
      )}
      {home && (
        <button id="category-all" className="browse-all" type="button" onClick={() => filterBy('all')}>
          {en ? `Browse all ${TOOLS.length} tools` : `Lihat semua ${TOOLS.length} alat`}
        </button>
      )}
      <figure aria-label={t.quoteLabel} className="theme-quote directory-quote">
        <Quote className="note-quote" size={32} fill="currentColor" aria-hidden="true" />
        <blockquote key={quoteIndex}>{en ? quote.en : quote.idText}</blockquote>
        <figcaption>{getQuoteSource(quote.source, language)}</figcaption>
        <div className="note-actions">
          {seasonalTheme === 'mothers-day' && <>
            <button type="button" data-quotes-paused={paused} onClick={() => setPaused(value => !value)}>
              {language === 'id' ? (paused ? 'Lanjutkan' : 'Jeda') : (paused ? 'Resume' : 'Pause')}
            </button>
            <span>{quoteIndex + 1} / {quotes.length}</span>
          </>}
          {quotes.length > 1 && (
            <button type="button" onClick={() => {
              const offset = 1 + Math.floor(Math.random() * (quotes.length - 1));
              setQuoteIndex(index => (index + offset) % quotes.length);
            }}>
              <Shuffle size={15} aria-hidden="true" />
              {language === 'id' ? 'Acak lagi' : 'Shuffle'}
            </button>
          )}
        </div>
      </figure>
      {paletteOpen && <div className="fixed inset-0 z-[100] flex items-start justify-center bg-slate-950/50 px-3 pt-[12vh]" onMouseDown={(event) => { if (event.target === event.currentTarget) setPaletteOpen(false); }}>
        <section role="dialog" aria-modal="true" aria-label={language === 'en' ? 'Find a tool' : 'Cari alat'} className="w-full max-w-xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
          <div className="flex items-center gap-3 border-b border-slate-200 px-4"><Command size={18} className="shrink-0 text-slate-500"/><input ref={paletteInput} type="search" role="combobox" aria-expanded="true" aria-controls="tool-palette-results" aria-activedescendant={paletteResults[paletteIndex] ? `palette-${paletteResults[paletteIndex].id}` : undefined} value={paletteQuery} onChange={(event) => { setPaletteQuery(event.target.value); setPaletteIndex(0); }} placeholder={language === 'en' ? 'Search tools in Indonesian or English…' : 'Cari alat dalam Bahasa Indonesia atau Inggris…'} className="min-w-0 flex-1 py-4 text-base text-slate-900 outline-none"/><button ref={closePaletteButton} type="button" onClick={() => setPaletteOpen(false)} aria-label={language === 'en' ? 'Close search' : 'Tutup pencarian'} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"><X size={18}/></button></div>
          <ul id="tool-palette-results" role="listbox" className="max-h-[60vh] overflow-y-auto p-2">{paletteResults.slice(0, 12).map((tool, index) => <li key={tool.id} id={`palette-${tool.id}`} role="option" aria-selected={index === paletteIndex}><button type="button" tabIndex={-1} onMouseEnter={() => setPaletteIndex(index)} onClick={() => { rememberTool(tool.id, paletteIntent); setPaletteOpen(false); }} className={`flex w-full items-center justify-between rounded-lg px-3 py-3 text-left ${index === paletteIndex ? 'bg-blue-50 text-blue-900' : 'text-slate-700 hover:bg-slate-50'}`}><span><span className="block text-sm font-medium">{language === 'en' ? toolCatalogEN[tool.id]?.title ?? tool.title : tool.title}</span><span className="mt-0.5 block text-xs text-slate-500">{language === 'en' ? groupCatalogEN[tool.group]?.name ?? tool.group : tool.group}</span></span>{recent.includes(tool.id) && <span className="text-xs text-slate-500">{language === 'en' ? 'Recent' : 'Terakhir dipakai'}</span>}</button></li>)}{paletteResults.length === 0 && <li className="p-4 text-sm text-slate-500">{t.notFound}</li>}</ul>
          <p className="border-t border-slate-100 px-4 py-2 text-xs text-slate-500">↑ ↓ {language === 'en' ? 'to move' : 'untuk memilih'} · Enter {language === 'en' ? 'to open' : 'untuk membuka'} · Esc {language === 'en' ? 'to close' : 'untuk menutup'}</p>
        </section>
      </div>}
    </div>
  );
}
