import { useState } from 'react';
import { Download, FileText, Plus, Table2, Presentation, Trash2 } from 'lucide-react';
import { Document, Packer, Paragraph, TextRun } from 'docx';
import PptxGenJS from 'pptxgenjs';
import * as XLSX from 'xlsx';

type SuiteTab = 'docs' | 'sheets' | 'slides';
interface Slide { title: string; body: string }

const initialRows = Array.from({ length: 10 }, (_, row) =>
  Array.from({ length: 6 }, (_, col) => row === 0 ? `Kolom ${col + 1}` : ''),
);
const initialSlides: Slide[] = [{ title: 'Presentasi baru', body: 'Tambahkan isi presentasi di sini.' }];

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function OfficeSuiteTool() {
  const [tab, setTab] = useState<SuiteTab>('docs');
  const [docTitle, setDocTitle] = useState('Dokumen baru');
  const [docBody, setDocBody] = useState('Mulai menulis dokumen kamu di sini.');
  const [rows, setRows] = useState<string[][]>(initialRows);
  const [slides, setSlides] = useState<Slide[]>(initialSlides);
  const [notice, setNotice] = useState('Perubahan tersimpan otomatis di sesi ini.');

  const exportDocx = async () => {
    const paragraphs = docBody.split('\n').map((line) => new Paragraph({ children: [new TextRun(line || ' ')] }));
    const blob = await Packer.toBlob(new Document({ sections: [{ children: paragraphs }] }));
    downloadBlob(blob, `${docTitle.trim() || 'dokumen'}.docx`);
    setNotice('Dokumen berhasil diekspor ke DOCX.');
  };

  const updateCell = (rowIndex: number, colIndex: number, value: string) => {
    setRows((current) => current.map((row, r) => row.map((cell, c) => r === rowIndex && c === colIndex ? value : cell)));
  };

  const exportWorkbook = (type: 'xlsx' | 'csv') => {
    const sheet = XLSX.utils.aoa_to_sheet(rows);
    if (type === 'csv') {
      downloadBlob(new Blob([XLSX.utils.sheet_to_csv(sheet)], { type: 'text/csv;charset=utf-8' }), 'lembar-kerja.csv');
    } else {
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, sheet, 'Lembar 1');
      const bytes = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
      downloadBlob(new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), 'lembar-kerja.xlsx');
    }
    setNotice(`Spreadsheet berhasil diekspor ke ${type.toUpperCase()}.`);
  };

  const exportSlides = async () => {
    const deck = new PptxGenJS();
    deck.layout = 'LAYOUT_WIDE';
    deck.author = 'Office Suite';
    slides.forEach((content) => {
      const slide = deck.addSlide();
      slide.background = { color: 'F8FAFC' };
      slide.addText(content.title || 'Tanpa judul', { x: 0.8, y: 0.8, w: 11.7, h: 1.2, fontFace: 'Aptos Display', fontSize: 32, bold: true, color: '0F172A', breakLine: false });
      slide.addShape(deck.ShapeType.line, { x: 0.8, y: 2.1, w: 2.2, h: 0, line: { color: '2563EB', width: 3 } });
      slide.addText(content.body || '', { x: 0.8, y: 2.6, w: 11.3, h: 3.8, fontFace: 'Aptos', fontSize: 20, color: '334155', breakLine: false, valign: 'top' });
    });
    const output = await deck.write({ outputType: 'blob' });
    const blob = output instanceof Blob ? output : new Blob([output as BlobPart], { type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation' });
    downloadBlob(blob, 'presentasi.pptx');
    setNotice('Presentasi berhasil diekspor ke PPTX.');
  };

  const tabs: { id: SuiteTab; label: string; icon: typeof FileText }[] = [
    { id: 'docs', label: 'Docs', icon: FileText },
    { id: 'sheets', label: 'Sheets', icon: Table2 },
    { id: 'slides', label: 'Slides', icon: Presentation },
  ];

  return (
    <section className="mx-auto max-w-6xl space-y-5">
      <header>
        <h1 className="text-xl font-bold text-gray-900 sm:text-2xl">Office Suite</h1>
        <p className="mt-1 text-sm text-gray-500">Buat dokumen, spreadsheet, dan presentasi langsung di browser.</p>
      </header>

      <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
        <nav className="flex gap-1 border-b border-gray-200 bg-gray-50 p-2" aria-label="Aplikasi Office Suite">
          {tabs.map(({ id, label, icon: Icon }) => (
            <button key={id} type="button" onClick={() => setTab(id)} className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition ${tab === id ? 'bg-white text-blue-700 shadow-sm ring-1 ring-gray-200' : 'text-gray-600 hover:bg-white hover:text-gray-900'}`}>
              <Icon size={16} />{label}
            </button>
          ))}
          <span className="ml-auto hidden items-center pr-3 text-xs text-gray-500 sm:inline">{notice}</span>
        </nav>

        {tab === 'docs' && (
          <div className="space-y-4 p-4 sm:p-6">
            <div className="flex flex-col gap-3 sm:flex-row">
              <input aria-label="Nama dokumen" value={docTitle} onChange={(event) => setDocTitle(event.target.value)} className="min-w-0 flex-1 rounded-lg border border-gray-200 px-3 py-2 text-sm font-semibold text-gray-800 outline-none focus:border-blue-400" />
              <button type="button" onClick={exportDocx} className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"><Download size={16} /> Ekspor DOCX</button>
            </div>
            <textarea aria-label="Isi dokumen" value={docBody} onChange={(event) => setDocBody(event.target.value)} className="min-h-[420px] w-full resize-y rounded-xl border border-gray-200 bg-white p-6 text-sm leading-7 text-gray-800 outline-none focus:border-blue-300 focus:ring-2 focus:ring-blue-50" placeholder="Tulis dokumen..." />
            <p className="text-xs text-gray-500">Dokumen disusun sebagai teks dan paragraf sederhana. File DOCX dibuat saat diekspor.</p>
          </div>
        )}

        {tab === 'sheets' && (
          <div className="space-y-4 p-4 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div><h2 className="text-sm font-semibold text-gray-900">Lembar kerja</h2><p className="text-xs text-gray-500">Klik sel untuk mengedit nilainya.</p></div>
              <div className="flex gap-2">
                <button type="button" onClick={() => exportWorkbook('csv')} className="rounded-lg border border-gray-200 px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50">Ekspor CSV</button>
                <button type="button" onClick={() => exportWorkbook('xlsx')} className="rounded-lg bg-blue-600 px-3 py-2 text-sm font-semibold text-white hover:bg-blue-700">Ekspor XLSX</button>
              </div>
            </div>
            <div className="overflow-auto rounded-lg border border-gray-200">
              <table className="min-w-[680px] border-collapse text-sm">
                <thead><tr><th className="w-10 border-b border-r bg-gray-50 px-2 py-2 text-xs text-gray-400">#</th>{rows[0].map((_, col) => <th key={col} className="border-b border-r bg-gray-50 px-2 py-2 text-xs font-semibold text-gray-600">{String.fromCharCode(65 + col)}</th>)}</tr></thead>
                <tbody>{rows.map((row, rowIndex) => <tr key={rowIndex}><th className="border-r border-b bg-gray-50 px-2 py-1 text-xs font-normal text-gray-400">{rowIndex + 1}</th>{row.map((cell, colIndex) => <td key={colIndex} className="border-r border-b p-0"><input aria-label={`Sel ${rowIndex + 1}, ${colIndex + 1}`} value={cell} onChange={(event) => updateCell(rowIndex, colIndex, event.target.value)} className={`h-9 w-full min-w-24 px-2 outline-none focus:bg-blue-50 ${rowIndex === 0 ? 'font-medium text-gray-800' : 'text-gray-700'}`} /></td>)}</tr>)}</tbody>
              </table>
            </div>
            <button type="button" onClick={() => setRows((current) => [...current, Array.from({ length: 6 }, () => '')])} className="inline-flex items-center gap-1.5 text-sm font-medium text-blue-700 hover:text-blue-800"><Plus size={16} /> Tambah baris</button>
          </div>
        )}

        {tab === 'slides' && (
          <div className="space-y-4 p-4 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div><h2 className="text-sm font-semibold text-gray-900">Presentasi</h2><p className="text-xs text-gray-500">Tulis judul dan isi setiap slide.</p></div>
              <button type="button" onClick={exportSlides} className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"><Download size={16} /> Ekspor PPTX</button>
            </div>
            <div className="space-y-3">
              {slides.map((slide, index) => <article key={index} className="rounded-xl border border-gray-200 p-4">
                <div className="mb-3 flex items-center justify-between"><span className="text-xs font-semibold uppercase tracking-wide text-gray-500">Slide {index + 1}</span>{slides.length > 1 && <button type="button" aria-label={`Hapus slide ${index + 1}`} onClick={() => setSlides((current) => current.filter((_, i) => i !== index))} className="rounded-md p-1.5 text-gray-400 hover:bg-red-50 hover:text-red-600"><Trash2 size={15} /></button>}</div>
                <input aria-label={`Judul slide ${index + 1}`} value={slide.title} onChange={(event) => setSlides((current) => current.map((item, i) => i === index ? { ...item, title: event.target.value } : item))} className="mb-3 w-full rounded-lg border border-gray-200 px-3 py-2 text-base font-semibold text-gray-900 outline-none focus:border-blue-400" placeholder="Judul slide" />
                <textarea aria-label={`Isi slide ${index + 1}`} value={slide.body} onChange={(event) => setSlides((current) => current.map((item, i) => i === index ? { ...item, body: event.target.value } : item))} className="min-h-28 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm leading-6 text-gray-700 outline-none focus:border-blue-400" placeholder="Isi slide" />
              </article>)}
            </div>
            <button type="button" onClick={() => setSlides((current) => [...current, { title: '', body: '' }])} className="inline-flex items-center gap-1.5 text-sm font-medium text-blue-700 hover:text-blue-800"><Plus size={16} /> Tambah slide</button>
          </div>
        )}
      </div>
      <p className="text-center text-xs text-gray-500">Semua isi tersimpan sementara di browser. Ekspor file untuk menyimpan hasilnya.</p>
    </section>
  );
}
