import { useEffect, useMemo, useRef, useState } from 'react';
import {
  MapPinned, Clipboard, Printer, ArrowDown, ArrowLeft, ArrowRight, CalendarDays, Calculator, Combine, Crop, Eraser, FileImage, Camera, Link2, HardDrive, Hash, Clock3, ListTodo, Timer, GraduationCap, Shuffle, BookOpenCheck, CircleDot,
  FileSearch, FileSignature, Files, FileText, Film, Gamepad2, Image, Images, KeyRound, Minimize2, ScanLine,
  PanelsTopLeft, QrCode, ScanText, Scissors, Shield, Sparkles, Table2, Wrench, Wallet, Receipt, Star, X, Command,
  type LucideIcon,
} from 'lucide-react';
import type { ToolId } from '../../types';
import type { SeasonalTheme } from '../layout/SeasonalEffects';
import SeasonalAsciiBackdrop, { ChristmasHeroBackdrop } from '../layout/SeasonalAsciiBackdrop';
import { themeQuotes } from '../../data/theme-quotes';
import { PROFESSION_OPTIONS, rankToolMatch, readToolIds, toolMatchesProfession } from '../../utils/dashboard-preferences.mjs';
import { useLanguage } from '../../i18n/LanguageContext';
import { groupCatalogEN, toolCatalogEN } from '../../i18n/catalog.en';
import {
  BaubleWatermarkSVG,
  ChristmasCardAccentSVG,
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
      <span className="pointer-events-none absolute right-2 top-1 z-20">
        <ChristmasCardAccentSVG category={category} />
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

export function ToolDashboard({ onSelectTool, activeGroup, onActiveGroupChange, seasonalTheme }: ToolDashboardProps) {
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
  const [search, setSearch] = useState('');
  const validToolIds = useMemo(() => TOOLS.map((tool) => tool.id), []);
  const [favorites, setFavorites] = useState<string[]>(() => readDashboardToolIds('fwt.favorites.v1', validToolIds));
  const [recent, setRecent] = useState<string[]>(() => readDashboardToolIds('fwt.recent.v1', validToolIds, 8));
  const [profession, setProfession] = useState(() => { try { const saved = JSON.parse(localStorage.getItem('fwt.profession.v1') ?? 'null'); return PROFESSION_OPTIONS.includes(saved) ? saved : ''; } catch { return ''; } });
  const [professionSettings, setProfessionSettings] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [paletteQuery, setPaletteQuery] = useState('');
  const [paletteIndex, setPaletteIndex] = useState(0);
  const paletteInput = useRef<HTMLInputElement>(null);
  const groupsRef = useRef<HTMLElement>(null);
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
  const visibleTools = query ? filteredTools : activeGroup === 'favorites'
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
  const openPalette = (value = '') => { setPaletteQuery(value); setPaletteIndex(0); setPaletteOpen(true); };
  useEffect(() => {
    if (!paletteOpen) return;
    paletteInput.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); setPaletteOpen(false); }
      else if (event.key === 'ArrowDown') { event.preventDefault(); setPaletteIndex((index) => Math.min(index + 1, Math.max(0, paletteResults.length - 1))); }
      else if (event.key === 'ArrowUp') { event.preventDefault(); setPaletteIndex((index) => Math.max(index - 1, 0)); }
      else if (event.key === 'Enter' && paletteResults[paletteIndex]) { event.preventDefault(); rememberTool(paletteResults[paletteIndex].id); setPaletteOpen(false); setSearch(''); }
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

  return (
    <div className="mx-auto w-full max-w-6xl px-4 pb-12 sm:px-6">
      <header className={`dashboard-hero relative mb-8 overflow-hidden px-2 py-12 text-center sm:mb-10 sm:py-16 ${seasonalTheme !== 'default' ? `dashboard-hero-${seasonalTheme} dashboard-hero-seasonal` : ''}`}>
        {seasonalTheme === 'mothers-day' && (
          <img className="mothers-day-art" src="/seasonal/mothers-day-hero.webp" alt="" width={1672} height={941} fetchPriority="high" />
        )}
        {seasonalTheme === 'default' ? <>
          <span className="dashboard-hero-orbit dashboard-hero-orbit-one" aria-hidden="true"><FileImage size={30} /></span>
          <span className="dashboard-hero-orbit dashboard-hero-orbit-two" aria-hidden="true"><Scissors size={26} /></span>
          <span className="dashboard-hero-orbit dashboard-hero-orbit-three" aria-hidden="true"><Minimize2 size={25} /></span>
        </> : seasonalTheme !== 'christmas' && seasonalTheme !== 'mothers-day' && <SeasonalAsciiBackdrop theme={seasonalTheme} />}
        <div className={`relative z-10 mx-auto max-w-3xl ${seasonalTheme !== 'default' ? 'seasonal-hero-content' : ''}`}>
          {seasonalTheme !== 'default' && <div className={`seasonal-edition-badge seasonal-edition-badge-${seasonalTheme}`}><span aria-hidden="true">✦</span>{language === 'id' ? `EDISI KHUSUS · ${seasonalCopy[seasonalTheme].name}` : `SPECIAL EDITION · ${copyFor(seasonalTheme).name}`}<span aria-hidden="true">✦</span></div>}
          {seasonalTheme === 'default' ? <p className="text-sm font-semibold tracking-wide text-blue-700">{t.tools}</p> : seasonalTheme !== 'christmas' && <p className={`seasonal-hero-eyebrow seasonal-hero-eyebrow-${seasonalTheme}`}>{copyFor(seasonalTheme).eyebrow}</p>}
          <h1 className={`mt-3 text-4xl font-bold tracking-tight sm:text-5xl ${seasonalTheme === 'default' ? 'text-slate-950' : 'seasonal-hero-title'}`}>{seasonalTheme === 'default' ? <>{t.heroTitle} <span className="text-blue-600">{t.heroAccent}</span></> : <>{copyFor(seasonalTheme).title} <span>{copyFor(seasonalTheme).accent}</span></>}</h1>
          <p className={`mx-auto mt-4 max-w-xl text-base leading-7 ${seasonalTheme === 'default' ? 'text-slate-600' : 'seasonal-hero-copy'}`}>{seasonalTheme === 'default' ? t.heroBody : copyFor(seasonalTheme).message}</p>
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
          <label className="mx-auto mt-7 block max-w-2xl text-left">
            <span className="sr-only">{language === 'id' ? 'Cari alat' : 'Search tools'}</span>
            <input
              type="search"
              value={search}
              placeholder={t.search}
              onChange={(event) => setSearch(event.target.value)}
              onClick={() => { if (window.matchMedia('(pointer: coarse)').matches && !paletteOpen) openPalette(search); }}
              className="w-full rounded-2xl border border-slate-200 bg-white/95 px-5 py-4 text-base text-slate-900 shadow-lg shadow-blue-900/5 outline-none transition placeholder:text-slate-400 focus:border-blue-400 focus:ring-4 focus:ring-blue-100"
            />
          </label>
          {!search && (
            <div className="dashboard-hero-shortcuts mt-5 flex flex-wrap items-center justify-center gap-2">
              {([
                [t.quickCompressPdf, 'compress'], [t.quickMergePdf, 'merge'], [t.quickCompressImage, 'image-optimizer'],
              ] as const).map(([label, id]) => (
                <button key={id} type="button" onClick={() => rememberTool(id)} className={`rounded-full border px-4 py-2 text-sm font-medium transition hover:-translate-y-0.5 hover:shadow-md ${seasonalTheme === 'christmas' ? '' : 'border-blue-100 bg-white/80 text-slate-700 hover:border-blue-300 hover:text-blue-700'}`}>
                  {label}<ArrowRight size={14} className="ml-1.5 inline-block" />
                </button>
              ))}
            </div>
          )}
          {!search && !activeGroup && (
            <button type="button" onClick={() => groupsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })} className={`dashboard-hero-see-all mt-8 inline-flex items-center gap-2 text-sm font-semibold transition hover:gap-3 ${seasonalTheme === 'christmas' ? '' : 'text-blue-700'}`}>
              {t.seeAll} <ArrowDown size={16} />
            </button>
          )}
        </div>
        {seasonalTheme === 'christmas' && <ChristmasHeroBackdrop />}
      </header>

      {!query && !activeGroup ? (
        <>
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-slate-500">{language === 'en' ? 'Quick search: Ctrl/⌘ + K' : 'Pencarian cepat: Ctrl/⌘ + K'}</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => onActiveGroupChange('favorites')} className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"><Star size={15} className="text-amber-600"/>{t.favorites} ({favorites.length})</button>
            <button type="button" onClick={() => setProfessionSettings((open) => !open)} className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">{profession ? (language === 'en' ? 'Change profession' : 'Ganti profesi') : (language === 'en' ? 'Set profession' : 'Atur profesi')}</button>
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
        {suggestedTools.length > 0 && <section className="mb-6 rounded-2xl border border-blue-100 bg-blue-50/50 p-4"><h2 className="font-semibold text-slate-900">{language === 'en' ? 'For your profession' : 'Untuk profesimu'}</h2><div className="mt-3 flex flex-wrap gap-2">{suggestedTools.slice(0, 8).map((tool) => <button key={tool.id} type="button" onClick={() => rememberTool(tool.id)} className="rounded-full border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 hover:border-blue-300">{language === 'en' ? toolCatalogEN[tool.id]?.title ?? tool.title : tool.title}</button>)}</div><p className="mt-2 text-xs text-slate-500">{language === 'en' ? 'All other tools remain available in their categories.' : 'Semua alat lain tetap tersedia di kategorinya.'}</p></section>}
        {(favorites.length > 0 || recent.length > 0) && <div className="mb-6 grid grid-cols-1 gap-4 lg:grid-cols-2">
          {favorites.length > 0 && <section className={`relative isolate overflow-hidden rounded-2xl border p-4 pt-6 shadow-sm ${seasonalTheme === 'christmas' ? 'border-[#E8DEC8] bg-gradient-to-br from-white via-[#FDFBF7] to-[#F2F7F1]' : 'border-slate-200 bg-white'}`}>
            {seasonalTheme === 'christmas' && <ChristmasCardDecor category="Lainnya" index={8}/>}
            <h2 className="relative z-10 flex items-center gap-2 font-semibold text-slate-900"><Star size={16} className="text-[#B88928]" fill="currentColor"/>{language === 'en' ? 'Favorites' : 'Favorit'}</h2>
            <div className="relative z-10 mt-3 flex flex-wrap gap-2">{favorites.map((id) => TOOLS.find((tool) => tool.id === id)).filter((tool): tool is ToolItem => Boolean(tool)).map((tool) => <button key={tool.id} type="button" onClick={() => rememberTool(tool.id)} className={`rounded-full border px-3 py-2 text-sm transition ${seasonalTheme === 'christmas' ? 'border-[#E8DEC8] bg-white/90 text-slate-700 hover:border-[#8B1E24]/40 hover:text-[#8B1E24]' : 'border-slate-200 text-slate-700 hover:bg-slate-50'}`}>{language === 'en' ? toolCatalogEN[tool.id]?.title ?? tool.title : tool.title}</button>)}</div>
          </section>}
          {recent.length > 0 && <section className={`relative isolate overflow-hidden rounded-2xl border p-4 pt-6 shadow-sm ${seasonalTheme === 'christmas' ? 'border-[#E8DEC8] bg-gradient-to-br from-white via-[#FDFBF7] to-[#F2F7F1]' : 'border-slate-200 bg-white'}`}>
            {seasonalTheme === 'christmas' && <ChristmasCardDecor category="PDF" index={9}/>}
            <h2 className="relative z-10 flex items-center gap-2 font-semibold text-slate-900"><Clock3 size={16} className="text-[#17633C]"/>{language === 'en' ? 'Recently used' : 'Terakhir dipakai'}</h2>
            <div className="relative z-10 mt-3 flex flex-wrap gap-2">{recent.map((id) => TOOLS.find((tool) => tool.id === id)).filter((tool): tool is ToolItem => Boolean(tool)).map((tool) => <button key={tool.id} type="button" onClick={() => rememberTool(tool.id)} className={`rounded-full border px-3 py-2 text-sm transition ${seasonalTheme === 'christmas' ? 'border-[#D7E5D9] bg-white/90 text-slate-700 hover:border-[#17633C]/50 hover:text-[#17633C]' : 'border-slate-200 text-slate-700 hover:bg-slate-50'}`}>{language === 'en' ? toolCatalogEN[tool.id]?.title ?? tool.title : tool.title}</button>)}</div>
          </section>}
        </div>}
        <section ref={groupsRef} className="scroll-mt-8">
        <div className="mb-5">
          <h2 className="text-xl font-semibold tracking-tight text-slate-900">{t.categories}</h2>
          <p className="mt-1 text-sm text-slate-500">{t.categoryIntro}</p>
        </div>
        <div className={`grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 ${seasonalTheme === 'mothers-day' ? 'auto-rows-fr' : ''}`}>
          {GROUPS.map((group, index) => {
            const count = TOOLS.filter((tool) => tool.group === group.name).length;
            const GroupIcon = group.icon;
            const isChristmas = seasonalTheme === 'christmas';
            return (
              <button
                key={group.name}
                type="button"
                onClick={() => onActiveGroupChange(group.name)}
                className={`tool-card group relative isolate flex min-h-36 flex-col items-start rounded-2xl border p-5 text-left transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 ${isChristmas ? 'overflow-visible border-[#E8DEC8] bg-gradient-to-b from-white to-[#FDFBF7] pt-7 hover:-translate-y-1 hover:border-[#8B1E24]/40 hover:shadow-[0_12px_28px_-8px_rgba(139,30,36,0.12)]' : 'overflow-hidden border-slate-200 bg-white hover:border-blue-300 hover:shadow-md'} ${isChristmas ? 'christmas-frost-card' : seasonalTheme !== 'default' ? `seasonal-category-card seasonal-category-card-${seasonalTheme}` : ''}`}
              >
                {isChristmas && <ChristmasCardDecor category={group.name} index={index} />}
                {seasonalTheme !== 'default' && seasonalTheme !== 'christmas' && (seasonalTheme === 'mothers-day' ? <JasmineSprig className="jasmine jasmine-card" /> : <span className="seasonal-category-sticker" aria-hidden="true">{seasonalCopy[seasonalTheme].stickers[index % 6]}</span>)}
                <GroupIcon className={`tool-card-icon ${isChristmas ? 'hidden' : ''}`} size={76} strokeWidth={1.2} aria-hidden="true" />
                <span className={`relative z-10 text-lg font-semibold transition-colors ${isChristmas ? 'text-[#1E293B] group-hover:text-[#8B1E24]' : 'text-slate-900 group-hover:text-blue-700'}`}>{language === 'en' ? groupCatalogEN[group.name]?.name ?? group.name : group.name}</span>
                <span className="relative z-10 mt-2 text-sm leading-5 text-slate-600">{language === 'en' ? groupCatalogEN[group.name]?.description ?? group.description : group.description}</span>
                <span className={`relative z-10 mt-auto flex w-full items-center justify-between pt-4 text-xs font-medium ${isChristmas ? 'text-[#8B1E24]/80' : 'text-slate-500'}`}>
                  <span>{count} {t.toolCount}</span>
                  <span className={isChristmas ? 'grid h-8 w-8 place-items-center rounded-full border border-[#F5D0D0] bg-[#FDF2F2] transition-colors group-hover:border-[#8B1E24] group-hover:bg-[#8B1E24]' : ''}>
                    <ArrowRight size={15} className={`${isChristmas ? 'text-[#8B1E24] group-hover:text-white' : 'text-blue-600'} transition-transform group-hover:translate-x-1`} />
                  </span>
                </span>
              </button>
            );
          })}
        </div>
        </section>
        </>
      ) : (
        <>
          {!query && activeGroup && (
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">{activeGroup === 'favorites' ? t.favorites : language === 'en' ? groupCatalogEN[activeGroup]?.name ?? activeGroup : activeGroup}</h2>
                <p className="text-sm text-slate-500">{activeGroup === 'favorites' ? t.favoritesIntro : t.chooseTool}</p>
              </div>
              <button type="button" onClick={() => onActiveGroupChange(null)} className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-white hover:text-blue-700">
                <ArrowLeft size={16} /> {t.allCategories}
              </button>
            </div>
          )}
          {visibleTools.length > 0 ? (
            <div className={`grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 ${seasonalTheme === 'mothers-day' ? 'auto-rows-fr' : ''}`}>
              {visibleTools.map((tool, index) => {
                const isChristmas = seasonalTheme === 'christmas';
                const ToolIcon = TOOL_ICONS[tool.id] ?? Files;
                return (
                <div key={tool.id} className="relative h-full">
                <button
                  type="button"
                  onClick={() => rememberTool(tool.id)}
                  className={`tool-card group relative isolate h-full min-h-32 w-full rounded-2xl border p-5 text-left transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 ${isChristmas ? 'overflow-visible border-[#E8DEC8] bg-gradient-to-b from-white to-[#FDFBF7] pt-7 hover:-translate-y-1 hover:border-[#8B1E24]/40 hover:shadow-[0_12px_28px_-8px_rgba(139,30,36,0.12)]' : 'overflow-hidden border-slate-200 bg-white hover:border-blue-300 hover:shadow-md'} ${isChristmas ? 'christmas-frost-card' : seasonalTheme !== 'default' ? `seasonal-module-card seasonal-module-card-${seasonalTheme}` : ''}`}
                >
                  {isChristmas && <ChristmasCardDecor category={tool.group} index={index} />}
                  {seasonalTheme !== 'default' && seasonalTheme !== 'christmas' && seasonalTheme !== 'mothers-day' && <span className="seasonal-module-sticker" aria-hidden="true">{seasonalCopy[seasonalTheme].stickers[(index + 2) % 6]}</span>}
                  <ToolIcon className={`tool-card-icon ${isChristmas ? 'hidden' : ''}`} size={70} strokeWidth={1.2} aria-hidden="true" />
                  <span className="relative z-10 text-xs font-medium text-slate-500">{language === 'en' ? groupCatalogEN[tool.group]?.name ?? tool.group : tool.group}</span>
                  <span id={`tool-title-${tool.id}`} className={`relative z-10 mt-2 block text-base font-semibold transition-colors ${isChristmas ? 'text-[#1E293B] group-hover:text-[#8B1E24]' : 'text-slate-900 group-hover:text-blue-700'}`}>{language === 'en' ? toolCatalogEN[tool.id]?.title ?? tool.title : tool.title}</span>
                  <span className="relative z-10 mt-1 block text-sm leading-5 text-slate-600">{language === 'en' ? toolCatalogEN[tool.id]?.description ?? tool.description : tool.description}</span>
                </button>
                <button type="button" aria-label={favorites.includes(tool.id) ? (language === 'en' ? 'Remove from favorites' : 'Hapus dari favorit') : (language === 'en' ? 'Add to favorites' : 'Tambah ke favorit')} aria-describedby={`tool-title-${tool.id}`} aria-pressed={favorites.includes(tool.id)} onClick={() => toggleFavorite(tool.id)} className="absolute right-3 top-3 z-20 rounded-full border border-slate-200 bg-white p-2 text-amber-600 shadow-sm hover:bg-amber-50"><Star size={16} fill={favorites.includes(tool.id) ? 'currentColor' : 'none'}/></button>
                </div>
                );
              })}
            </div>
          ) : (
            <p className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">{activeGroup === 'favorites' ? t.favoriteEmpty : t.notFound}</p>
          )}
        </>
      )}
      {paletteOpen && <div className="fixed inset-0 z-[100] flex items-start justify-center bg-slate-950/50 px-3 pt-[12vh]" onMouseDown={(event) => { if (event.target === event.currentTarget) setPaletteOpen(false); }}>
        <section role="dialog" aria-modal="true" aria-label={language === 'en' ? 'Find a tool' : 'Cari alat'} className="w-full max-w-xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
          <div className="flex items-center gap-3 border-b border-slate-200 px-4"><Command size={18} className="shrink-0 text-slate-500"/><input ref={paletteInput} type="search" role="combobox" aria-expanded="true" aria-controls="tool-palette-results" aria-activedescendant={paletteResults[paletteIndex] ? `palette-${paletteResults[paletteIndex].id}` : undefined} value={paletteQuery} onChange={(event) => { setPaletteQuery(event.target.value); setSearch(event.target.value); setPaletteIndex(0); }} placeholder={language === 'en' ? 'Search tools in Indonesian or English…' : 'Cari alat dalam Bahasa Indonesia atau Inggris…'} className="min-w-0 flex-1 py-4 text-base text-slate-900 outline-none"/><button type="button" onClick={() => setPaletteOpen(false)} aria-label={language === 'en' ? 'Close search' : 'Tutup pencarian'} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"><X size={18}/></button></div>
          <ul id="tool-palette-results" role="listbox" className="max-h-[60vh] overflow-y-auto p-2">{paletteResults.slice(0, 12).map((tool, index) => <li key={tool.id} id={`palette-${tool.id}`} role="option" aria-selected={index === paletteIndex}><button type="button" onMouseEnter={() => setPaletteIndex(index)} onClick={() => { rememberTool(tool.id); setPaletteOpen(false); setSearch(''); }} className={`flex w-full items-center justify-between rounded-lg px-3 py-3 text-left ${index === paletteIndex ? 'bg-blue-50 text-blue-900' : 'text-slate-700 hover:bg-slate-50'}`}><span><span className="block text-sm font-medium">{language === 'en' ? toolCatalogEN[tool.id]?.title ?? tool.title : tool.title}</span><span className="mt-0.5 block text-xs text-slate-500">{language === 'en' ? groupCatalogEN[tool.group]?.name ?? tool.group : tool.group}</span></span>{recent.includes(tool.id) && <span className="text-xs text-slate-500">{language === 'en' ? 'Recent' : 'Terakhir dipakai'}</span>}</button></li>)}{paletteResults.length === 0 && <li className="p-4 text-sm text-slate-500">{t.notFound}</li>}</ul>
          <p className="border-t border-slate-100 px-4 py-2 text-xs text-slate-500">↑ ↓ {language === 'en' ? 'to move' : 'untuk memilih'} · Enter {language === 'en' ? 'to open' : 'untuk membuka'} · Esc {language === 'en' ? 'to close' : 'untuk menutup'}</p>
        </section>
      </div>}
    </div>
  );
}
