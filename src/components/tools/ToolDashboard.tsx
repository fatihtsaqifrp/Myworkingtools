import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Search, LayoutGrid, List, SlidersHorizontal, MapPinned, Clipboard, Printer, CalendarDays, Calculator, Combine, Crop, Eraser, FileImage, Camera, Link2, HardDrive, Hash, Clock3, ListTodo, Timer, GraduationCap, Shuffle, BookOpenCheck, CircleDot,
  FileSearch, FileSignature, Files, FileText, Film, Gamepad2, Image, Images, KeyRound, Minimize2, ScanLine,
  PanelsTopLeft, QrCode, ScanText, Scissors, Shield, Sparkles, Table2, Wrench, Wallet, Receipt, Star, X, Command,
  type LucideIcon,
} from 'lucide-react';
import type { ToolId } from '../../types';
import type { SeasonalTheme } from '../layout/SeasonalEffects';
import { FolderBuddy } from '../layout/FolderBuddy';
import SeasonalAsciiBackdrop, { BackdropPlaybackButton, ChristmasHeroBackdrop } from '../layout/SeasonalAsciiBackdrop';
import { themeQuotes } from '../../data/theme-quotes';
import { PROFESSION_OPTIONS, rankToolMatch, readToolIds, toolMatchesProfession } from '../../utils/dashboard-preferences.mjs';
import { useLanguage } from '../../i18n/LanguageContext';
import { groupCatalogEN, toolCatalogEN } from '../../i18n/catalog.en';
import {
  BaubleWatermarkSVG,
  ChristmasFrameWatermarkSVG,
  CoinsWatermarkSVG,
  FilmWatermarkSVG,
  GearWatermarkSVG,
  GiftBoxWatermarkSVG,
  HealthWatermarkSVG,
  OfficeBookWatermarkSVG,
  SoftFrostSnowCapSVG,
  SnowflakeWatermarkSVG,
  WaxSealDocWatermarkSVG,
} from '../common/ChristmasCardOrnaments';

interface ToolItem {
  id: ToolId;
  title: string;
  description: string;
  group: string;
}

interface ToolDashboardProps {
  search: string;
  setSearch: (value: string) => void;
  compact: boolean;
  onCompactChange: (value: boolean) => void;
  onSelectTool: (id: ToolId) => void;
  activeGroup: string | null;
  onActiveGroupChange: (group: string | null) => void;
  seasonalTheme: SeasonalTheme;
}

const TOOLS: ToolItem[] = [
  { id: 'background-remover', title: 'Hapus latar foto', description: 'Pilih Cloud untuk hasil lebih detail atau lokal tanpa biaya.', group: 'Gambar' },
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

const GROUPS = [
  { name: 'Gambar', description: 'Kompres, bersihkan, atau ambil teks dari gambar.', icon: Image },
  { name: 'PDF', description: 'Gabungkan, rapikan, kompres, dan ubah halaman PDF.', icon: Files },
  { name: 'Dokumen', description: 'Konversi, olah tabel, dan buat dokumen.', icon: PanelsTopLeft },
  { name: 'Office Suite', description: 'Buat dokumen, spreadsheet, dan presentasi.', icon: PanelsTopLeft },
  { name: 'Media', description: 'Kompres atau potong audio dan video.', icon: Film },
  { name: 'Lainnya', description: 'Alat bantu dan permainan ringan.', icon: Sparkles },
  { name: 'Engineering', description: 'Kumpulan kalkulator dan alat visual yang gampang dicoba.', icon: Wrench },
  { name: 'Kesehatan', description: 'Kalkulator klinis dan kebidanan untuk tenaga kesehatan.', icon: Shield },
  { name: 'Keuangan', description: 'Pilih buku pribadi atau perusahaan dengan halaman pencatatan terpisah.', icon: Wallet },
  { name: 'Pendidikan', description: 'Alat bantu pengajaran, belajar, dan kegiatan kelas.', icon: GraduationCap },
];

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

function ChristmasCardDecor({ category, index }: { category: string; index: number }) {
  const Watermark = category === 'Gambar'
    ? ChristmasFrameWatermarkSVG
    : category === 'PDF'
      ? WaxSealDocWatermarkSVG
      : category === 'Dokumen'
        ? GiftBoxWatermarkSVG
        : category === 'Office Suite'
          ? OfficeBookWatermarkSVG
          : category === 'Media'
            ? FilmWatermarkSVG
            : category === 'Lainnya'
              ? SnowflakeWatermarkSVG
              : category === 'Engineering'
                ? GearWatermarkSVG
                : category === 'Kesehatan'
                  ? HealthWatermarkSVG
                  : category === 'Keuangan'
                    ? CoinsWatermarkSVG
                    : BaubleWatermarkSVG;

  return (
    <>
      <span className="pointer-events-none absolute -top-2.5 inset-x-0 z-10">
        <SoftFrostSnowCapSVG flip={index % 2 === 1} />
      </span>
      <span className="christmas-card-watermark pointer-events-none absolute bottom-1 right-1 z-0">
        <Watermark />
      </span>
    </>
  );
}


const TOOL_ICONS: Partial<Record<ToolId, LucideIcon>> = {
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

export function ToolDashboard({ search, setSearch, compact, onCompactChange, onSelectTool, activeGroup, onActiveGroupChange, seasonalTheme }: ToolDashboardProps) {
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
  const [professionSettings, setProfessionSettings] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [paletteQuery, setPaletteQuery] = useState('');
  const [paletteIndex, setPaletteIndex] = useState(0);
  const paletteInput = useRef<HTMLInputElement>(null);
  const query = search.trim().toLocaleLowerCase(language === 'id' ? 'id' : 'en');
  const filteredTools = useMemo(() => {
    if (!query) return TOOLS;
    const searchTerm = query.replace(/itenerary|itenerari/g, 'itinerary');
    return TOOLS.filter((tool) => {
      const english = toolCatalogEN[tool.id];
      const groupEnglish = groupCatalogEN[tool.group];
      return `${tool.title} ${tool.description} ${tool.group} ${english?.title ?? ''} ${english?.description ?? ''} ${groupEnglish?.name ?? ''}`.toLocaleLowerCase(language === 'id' ? 'id' : 'en').includes(searchTerm);
    });
  }, [query, language]);
  const visibleTools = query || !activeGroup ? filteredTools : activeGroup === 'recent'
    ? recent.flatMap(id => TOOLS.filter(tool => tool.id === id))
    : activeGroup === 'favorites'
    ? filteredTools.filter((tool) => favorites.includes(tool.id))
    : filteredTools.filter((tool) => tool.group === activeGroup);
  const paletteResults = useMemo(() => TOOLS.map((tool) => {
    const english = toolCatalogEN[tool.id];
    const score = rankToolMatch(`${tool.title} ${english?.title ?? ''}`, `${tool.description} ${english?.description ?? ''}`, `${tool.group} ${groupCatalogEN[tool.group]?.name ?? ''}`, paletteQuery);
    return { tool, score };
  }).filter((entry) => entry.score > 0).sort((a, b) => b.score - a.score || (recent.indexOf(a.tool.id) < 0 ? Infinity : recent.indexOf(a.tool.id)) - (recent.indexOf(b.tool.id) < 0 ? Infinity : recent.indexOf(b.tool.id))).map((entry) => entry.tool), [paletteQuery, recent]);
  const suggestedTools = profession ? TOOLS.filter((tool) => toolMatchesProfession(tool, profession)) : [];
  const rememberTool = (id: ToolId) => {
    const next = [id, ...recent.filter((item) => item !== id)].slice(0, 8);
    setRecent(next); localStorage.setItem('fwt.recent.v1', JSON.stringify(next)); onSelectTool(id);
  };
  const toggleFavorite = (id: ToolId) => {
    const next = favorites.includes(id) ? favorites.filter((item) => item !== id) : [id, ...favorites];
    setFavorites(next); localStorage.setItem('fwt.favorites.v1', JSON.stringify(next));
  };
  const paletteTrigger = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (!paletteOpen) paletteTrigger.current?.focus();
  }, [paletteOpen]);
  const openPalette = (value = '') => {
    if (!paletteOpen) paletteTrigger.current = document.activeElement as HTMLElement;
    setPaletteQuery(value); setPaletteIndex(0); setPaletteOpen(true);
  };
  useEffect(() => {
    if (!paletteOpen) return;
    paletteInput.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); setPaletteOpen(false); }
      else if (event.key === 'ArrowDown') { event.preventDefault(); setPaletteIndex((index) => Math.min(index + 1, Math.max(0, Math.min(12, paletteResults.length) - 1))); }
      else if (event.key === 'ArrowUp') { event.preventDefault(); setPaletteIndex((index) => Math.max(index - 1, 0)); }
      else if (event.key === 'Enter' && paletteResults[paletteIndex]) { event.preventDefault(); rememberTool(paletteResults[paletteIndex].id); setPaletteOpen(false); }
      else if (event.key === 'Tab') { event.preventDefault(); paletteInput.current?.focus(); }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [paletteOpen, paletteIndex, paletteResults]);
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => { if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); openPalette(); } };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const filters = [
    { id: null, label: en ? 'All tools' : 'Semua alat', icon: LayoutGrid, count: TOOLS.length },
    { id: 'favorites', label: t.favorites, icon: Star, count: favorites.length },
    { id: 'recent', label: en ? 'Recently used' : 'Terakhir dipakai', icon: Clock3, count: recent.length },
    ...GROUPS.map(group => ({
      id: group.name, icon: group.icon,
      label: en ? groupCatalogEN[group.name]?.name ?? group.name : group.name,
      count: TOOLS.filter(tool => tool.group === group.name).length,
    })),
  ];
  function filterBy(id: string | null) {
    setSearch('');
    onActiveGroupChange(id);
    window.scrollTo(0, 0);
  }
  useEffect(() => {
    if (paletteOpen) document.getElementById(`palette-${paletteResults[paletteIndex]?.id}`)?.scrollIntoView({ block: 'nearest' });
  }, [paletteIndex, paletteOpen, paletteResults]);
  const quickActions = !query && (
    <div className="quick-actions">
      {([[t.quickCompressPdf, 'compress', Minimize2], [t.quickMergePdf, 'merge', Combine],
         [t.quickCompressImage, 'image-optimizer', Image]] as const).map(([label, id, Icon]) =>
        <button type="button" key={id} id={`quick-${id}`} onClick={() => rememberTool(id)}><Icon size={15}/>{label}</button>)}
    </div>
  );
  const [motionPaused, setMotionPaused] = useState(false);
  const buddy = <FolderBuddy searching={!!query} empty={!!query && !visibleTools.length} winter={seasonalTheme === 'christmas'} />;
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
      <aside className="directory-side">
        <nav aria-label={t.categories}>
          {filters.map(({ id, label, icon: Icon, count }, i) => (
            <div key={id ?? 'all'}>
              {i === 3 && <h2>{en ? 'Categories' : 'Kategori'}</h2>}
              <button type="button" aria-pressed={!query && activeGroup === id} onClick={() => filterBy(id)}>
                <Icon size={18} aria-hidden="true" />{label}<span>{count}</span>
              </button>
            </div>
          ))}
        </nav>
        {standard && <figure aria-label={t.quoteLabel}>
          <blockquote>“{en ? quote.en : quote.idText}”</blockquote>
          <figcaption>{getQuoteSource(quote.source, language)}</figcaption>
        </figure>}
      </aside>
      <div className="min-w-0">
      {standard ? (
        <header className="directory-banner">
          <h1>{en ? 'What do you need' : 'Mau kerjakan'} <span>{en ? 'today?' : 'apa hari ini?'}</span></h1>
          {searchField}
          {quickActions}
          {buddy}
          <BackdropPlaybackButton paused={motionPaused} onToggle={() => setMotionPaused(value => !value)} />
        </header>
      ) : (
      <header className={`dashboard-hero relative mb-8 overflow-hidden px-2 py-12 text-center sm:mb-10 sm:py-16 dashboard-hero-${seasonalTheme} dashboard-hero-seasonal`}>
        {seasonalTheme === 'mothers-day' && (
          <img className="mothers-day-art" src="/seasonal/mothers-day-hero.webp" alt="" width={1672} height={941} fetchPriority="high" />
        )}
        {seasonalTheme !== 'christmas' && seasonalTheme !== 'mothers-day' && <SeasonalAsciiBackdrop theme={seasonalTheme} />}
        <div className="relative z-10 mx-auto max-w-3xl seasonal-hero-content">
          <div className={`seasonal-edition-badge seasonal-edition-badge-${seasonalTheme}`}><span aria-hidden="true">✦</span>{en ? `SPECIAL EDITION · ${copyFor(seasonalTheme).name}` : `EDISI KHUSUS · ${seasonalCopy[seasonalTheme].name}`}<span aria-hidden="true">✦</span></div>
          {seasonalTheme !== 'christmas' && <p className={`seasonal-hero-eyebrow seasonal-hero-eyebrow-${seasonalTheme}`}>{copyFor(seasonalTheme).eyebrow}</p>}
          <h1 className="seasonal-hero-title mt-3 text-4xl font-bold tracking-tight sm:text-5xl">{copyFor(seasonalTheme).title} <span>{copyFor(seasonalTheme).accent}</span></h1>
          <p className="seasonal-hero-copy mx-auto mt-4 max-w-xl text-base leading-7">{copyFor(seasonalTheme).message}</p>
          {searchField}
          {quickActions}
          <figure aria-label={t.quoteLabel} className="theme-quote mx-auto mt-8 max-w-3xl">
            <span className="theme-quote-mark" aria-hidden="true">“</span>
            <blockquote className="text-xl font-semibold leading-8 sm:text-2xl">{language === 'id' ? quote.idText : quote.en}</blockquote>
            <figcaption className="mt-3 text-xs font-semibold tracking-[.12em]">{getQuoteSource(quote.source, language)}</figcaption>
            {seasonalTheme === 'mothers-day' && (
              <div className="mt-3 flex flex-wrap items-center justify-center gap-3 text-sm">
                <button type="button" data-quotes-paused={paused} onClick={() => setPaused(value => !value)}>
                  {language === 'id' ? (paused ? 'Lanjutkan' : 'Jeda') : (paused ? 'Resume' : 'Pause')}
                </button>
                <span>{quoteIndex + 1} / {quotes.length}</span>
                <button type="button" onClick={() => {
                  const offset = 1 + Math.floor(Math.random() * (quotes.length - 1));
                  setQuoteIndex(index => (index + offset) % quotes.length);
                }}>
                  <Shuffle size={15} aria-hidden="true" />
                  {language === 'id' ? 'Acak lagi' : 'Shuffle'}
                </button>
              </div>
            )}
          </figure>
        </div>
        {seasonalTheme !== 'mothers-day' && buddy}
        {seasonalTheme === 'christmas' && <ChristmasHeroBackdrop />}
      </header>
      )}
      <div className="directory-toolbar">
        <h2 aria-live="polite">{query ? (en ? 'Search results' : 'Hasil pencarian') : filters.find(filter => filter.id === activeGroup)?.label} <span>{visibleTools.length}</span></h2>
        <select aria-label={t.categories} value={query ? 'search' : activeGroup ?? ''} onChange={event => filterBy(event.target.value || null)}>
          {query && <option value="search" disabled>{en ? 'Results' : 'Hasil'} ({visibleTools.length})</option>}
          {filters.map(filter => <option key={filter.id ?? 'all'} value={filter.id ?? ''}>{filter.label} ({filter.count})</option>)}
        </select>
        <button type="button" aria-expanded={professionSettings} onClick={() => setProfessionSettings(!professionSettings)}>
          <SlidersHorizontal size={16}/>{en ? 'Profession' : 'Profesi'}
        </button>
        <div className="view-switch">
          <button type="button" aria-label={en ? 'Grid' : 'Kisi'} aria-pressed={!compact} onClick={() => onCompactChange(false)}><LayoutGrid size={17}/></button>
          <button type="button" aria-label={en ? 'List' : 'Daftar'} aria-pressed={compact} onClick={() => onCompactChange(true)}><List size={18}/></button>
        </div>
      </div>

        {professionSettings && <section className="mb-6 rounded-2xl border border-slate-200 bg-white p-4" aria-label={language === 'en' ? 'Profession settings' : 'Pengaturan profesi'}>
          <div className="flex flex-wrap items-center gap-3"><label className="text-sm font-medium text-slate-700">{language === 'en' ? 'Choose a profession for suggestions' : 'Pilih profesi untuk saran alat'}<select className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 sm:min-w-72" value={profession} onChange={(event) => { const next = event.target.value; setProfession(next); if (next) localStorage.setItem('fwt.profession.v1', JSON.stringify(next)); else localStorage.removeItem('fwt.profession.v1'); }}>
            <option value="">{language === 'en' ? 'Choose…' : 'Pilih…'}</option>
            {PROFESSION_OPTIONS.map((option) => <option key={option} value={option}>{({ teacher: language === 'en' ? 'Teacher / lecturer' : 'Guru / dosen', student: language === 'en' ? 'Student' : 'Mahasiswa', health: language === 'en' ? 'Healthcare worker' : 'Tenaga kesehatan', 'business-it': language === 'en' ? 'Business / IT analyst' : 'Analis bisnis / IT', 'admin-hr': language === 'en' ? 'Administration / HR' : 'Administrasi / HR', 'finance-sme': language === 'en' ? 'Finance / small business' : 'Keuangan / UMKM', creator: language === 'en' ? 'Creator' : 'Kreator', engineer: language === 'en' ? 'Technician / engineer' : 'Teknisi / engineer', other: language === 'en' ? 'Other' : 'Lainnya' } as Record<string, string>)[option]}</option>)}
          </select></label>
          {profession && <button type="button" onClick={() => { setProfession(''); localStorage.removeItem('fwt.profession.v1'); }} className="rounded-lg px-3 py-2 text-sm text-slate-600 underline">{language === 'en' ? 'Clear selection' : 'Hapus pilihan'}</button>}</div>
          <p className="mt-2 text-xs text-slate-500">{language === 'en' ? 'Suggestions only reorder and label tools; no tools are hidden.' : 'Profesi hanya mengurutkan dan memberi label saran; semua alat tetap tersedia.'}</p>
        </section>}
        {!query && !activeGroup && suggestedTools.length > 0 && <section className="mb-6 rounded-2xl border border-blue-100 bg-blue-50/50 p-4"><h2 className="font-semibold text-slate-900">{language === 'en' ? 'For your profession' : 'Untuk profesimu'}</h2><div className="mt-3 flex flex-wrap gap-2">{suggestedTools.slice(0, 8).map((tool) => <button key={tool.id} type="button" onClick={() => rememberTool(tool.id)} className="rounded-full border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 hover:border-blue-300">{language === 'en' ? toolCatalogEN[tool.id]?.title ?? tool.title : tool.title}</button>)}</div><p className="mt-2 text-xs text-slate-500">{language === 'en' ? 'All other tools remain available in their categories.' : 'Semua alat lain tetap tersedia di kategorinya.'}</p></section>}
          {visibleTools.length > 0 ? (
            <div key={activeGroup ?? "all"} className={`tool-list ${compact ? 'compact' : ''} ${seasonalTheme === 'mothers-day' ? 'auto-rows-fr' : ''}`}>
              {visibleTools.map((tool, index) => {
                const isChristmas = seasonalTheme === 'christmas';
                const ToolIcon = TOOL_ICONS[tool.id] ?? Files;
                return (
                <div key={tool.id} data-group={tool.group} className="relative h-full">
                <button
                  type="button"
                  onClick={() => rememberTool(tool.id)}
                  id={`open-${tool.id}`}
                  aria-labelledby={`tool-title-${tool.id}`}
                  aria-describedby={`tool-description-${tool.id}`}
                  className={`tool-card group relative isolate h-full w-full border text-left transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 ${isChristmas ? 'overflow-visible' : 'overflow-hidden'}`}
                >
                  {seasonalTheme === 'mothers-day' && <JasmineSprig className="jasmine jasmine-card" />}
                  {isChristmas && !compact && <ChristmasCardDecor category={tool.group} index={index} />}
                  {seasonalTheme !== 'default' && seasonalTheme !== 'christmas' && seasonalTheme !== 'mothers-day' && <span className="seasonal-module-sticker" aria-hidden="true">{seasonalCopy[seasonalTheme].stickers[(index + 2) % 6]}</span>}
                  <ToolIcon className="tool-card-icon" size={70} strokeWidth={1.2} aria-hidden="true" />
                  <span className="tool-group relative z-10 text-xs font-medium text-slate-500">{language === 'en' ? groupCatalogEN[tool.group]?.name ?? tool.group : tool.group}</span>
                  <span id={`tool-title-${tool.id}`} className={`relative z-10 mt-2 block text-base font-semibold transition-colors ${isChristmas ? 'text-[#1E293B] group-hover:text-[#8B1E24]' : 'text-slate-900 group-hover:text-blue-700'}`}>{language === 'en' ? toolCatalogEN[tool.id]?.title ?? tool.title : tool.title}</span>
                  <span id={`tool-description-${tool.id}`} className="relative z-10 mt-1 block text-sm leading-5 text-slate-600">{language === 'en' ? toolCatalogEN[tool.id]?.description ?? tool.description : tool.description}</span>
                </button>
                <button type="button" aria-label={favorites.includes(tool.id) ? (language === 'en' ? 'Remove from favorites' : 'Hapus dari favorit') : (language === 'en' ? 'Add to favorites' : 'Tambah ke favorit')} aria-describedby={`tool-title-${tool.id}`} aria-pressed={favorites.includes(tool.id)} onClick={() => toggleFavorite(tool.id)} className="absolute right-3 top-3 z-20 rounded-full border border-slate-200 bg-white p-2 text-amber-600 shadow-sm hover:bg-amber-50"><Star size={16} fill={favorites.includes(tool.id) ? 'currentColor' : 'none'}/></button>
                </div>
                );
              })}
            </div>
          ) : (
            <p className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">{!query && activeGroup === 'favorites' ? t.favoriteEmpty : !query && activeGroup === 'recent' ? (en ? 'Tools you open will appear here.' : 'Alat yang kamu buka akan muncul di sini.') : t.notFound}</p>
          )}
      </div>
      {paletteOpen && <div className="fixed inset-0 z-[100] flex items-start justify-center bg-slate-950/50 px-3 pt-[12vh]" onMouseDown={(event) => { if (event.target === event.currentTarget) setPaletteOpen(false); }}>
        <section role="dialog" aria-modal="true" aria-label={language === 'en' ? 'Find a tool' : 'Cari alat'} className="w-full max-w-xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
          <div className="flex items-center gap-3 border-b border-slate-200 px-4"><Command size={18} className="shrink-0 text-slate-500"/><input ref={paletteInput} type="search" role="combobox" aria-expanded="true" aria-controls="tool-palette-results" aria-activedescendant={paletteResults[paletteIndex] ? `palette-${paletteResults[paletteIndex].id}` : undefined} value={paletteQuery} onChange={(event) => { setPaletteQuery(event.target.value); setPaletteIndex(0); }} placeholder={language === 'en' ? 'Search tools in Indonesian or English…' : 'Cari alat dalam Bahasa Indonesia atau Inggris…'} className="min-w-0 flex-1 py-4 text-base text-slate-900 outline-none"/><button type="button" onClick={() => setPaletteOpen(false)} aria-label={language === 'en' ? 'Close search' : 'Tutup pencarian'} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"><X size={18}/></button></div>
          <ul id="tool-palette-results" role="listbox" className="max-h-[60vh] overflow-y-auto p-2">{paletteResults.slice(0, 12).map((tool, index) => <li key={tool.id} id={`palette-${tool.id}`} role="option" aria-selected={index === paletteIndex}><button type="button" onMouseEnter={() => setPaletteIndex(index)} onClick={() => { rememberTool(tool.id); setPaletteOpen(false); }} className={`flex w-full items-center justify-between rounded-lg px-3 py-3 text-left ${index === paletteIndex ? 'bg-blue-50 text-blue-900' : 'text-slate-700 hover:bg-slate-50'}`}><span><span className="block text-sm font-medium">{language === 'en' ? toolCatalogEN[tool.id]?.title ?? tool.title : tool.title}</span><span className="mt-0.5 block text-xs text-slate-500">{language === 'en' ? groupCatalogEN[tool.group]?.name ?? tool.group : tool.group}</span></span>{recent.includes(tool.id) && <span className="text-xs text-slate-500">{language === 'en' ? 'Recent' : 'Terakhir dipakai'}</span>}</button></li>)}{paletteResults.length === 0 && <li className="p-4 text-sm text-slate-500">{t.notFound}</li>}</ul>
          <p className="border-t border-slate-100 px-4 py-2 text-xs text-slate-500">↑ ↓ {language === 'en' ? 'to move' : 'untuk memilih'} · Enter {language === 'en' ? 'to open' : 'untuk membuka'} · Esc {language === 'en' ? 'to close' : 'untuk menutup'}</p>
        </section>
      </div>}
    </div>
  );
}
