import { useMemo, useState } from 'react';
import { FileSpreadsheet, Upload } from 'lucide-react';
import * as XLSX from 'xlsx';
import JSZip from 'jszip';

interface WorkbookSheet {
  name: string;
  rows: string[][];
  formulas: number;
  formulaCells: Record<string, string>;
}

type EmbeddedImages = Record<string, string[]>;
const REL_NS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';

function resolvePackagePath(sourceFile: string, target: string): string {
  const parts = target.startsWith('/') ? [] : sourceFile.split('/').slice(0, -1);
  for (const part of target.replace(/^\//, '').split('/')) {
    if (!part || part === '.') continue;
    if (part === '..') parts.pop();
    else parts.push(part);
  }
  return parts.join('/');
}

async function extractEmbeddedImages(file: File, sheetNames: string[]): Promise<EmbeddedImages> {
  const zip = await JSZip.loadAsync(file);
  const readXml = async (path: string) => {
    const item = zip.file(path);
    return item ? new DOMParser().parseFromString(await item.async('text'), 'application/xml') : null;
  };
  const relationshipMap = (document: Document | null) => new Map(
    Array.from(document?.getElementsByTagNameNS('*', 'Relationship') ?? []).map((item) => [item.getAttribute('Id') ?? '', item.getAttribute('Target') ?? '']),
  );
  const workbookXml = await readXml('xl/workbook.xml');
  const workbookRels = relationshipMap(await readXml('xl/_rels/workbook.xml.rels'));
  const sheetNodes = Array.from(workbookXml?.getElementsByTagNameNS('*', 'sheet') ?? []);
  const output: EmbeddedImages = {};
  for (let index = 0; index < sheetNames.length; index += 1) {
    const relationshipId = sheetNodes[index]?.getAttributeNS(REL_NS, 'id');
    const sheetTarget = relationshipId ? workbookRels.get(relationshipId) : undefined;
    if (!sheetTarget) continue;
    const sheetPath = resolvePackagePath('xl/workbook.xml', sheetTarget);
    const sheetXml = await readXml(sheetPath);
    const drawingId = sheetXml?.getElementsByTagNameNS('*', 'drawing')[0]?.getAttributeNS(REL_NS, 'id');
    if (!drawingId) continue;
    const slash = sheetPath.lastIndexOf('/');
    const sheetDirectory = sheetPath.slice(0, slash);
    const sheetFilename = sheetPath.slice(slash + 1);
    const sheetRels = relationshipMap(await readXml(`${sheetDirectory}/_rels/${sheetFilename}.rels`));
    const drawingTarget = sheetRels.get(drawingId);
    if (!drawingTarget) continue;
    const drawingPath = resolvePackagePath(sheetPath, drawingTarget);
    const drawingXml = await readXml(drawingPath);
    if (!drawingXml) continue;
    const drawingSlash = drawingPath.lastIndexOf('/');
    const drawingDirectory = drawingPath.slice(0, drawingSlash);
    const drawingFilename = drawingPath.slice(drawingSlash + 1);
    const drawingRels = relationshipMap(await readXml(`${drawingDirectory}/_rels/${drawingFilename}.rels`));
    const pictures = Array.from(drawingXml.getElementsByTagNameNS('*', 'pic'));
    const dataUrls: string[] = [];
    for (const picture of pictures) {
      const embedId = picture.getElementsByTagNameNS('*', 'blip')[0]?.getAttributeNS(REL_NS, 'embed');
      const imageTarget = embedId ? drawingRels.get(embedId) : undefined;
      if (!imageTarget) continue;
      const imagePath = resolvePackagePath(drawingPath, imageTarget);
      const image = zip.file(imagePath);
      if (!image) continue;
      const extension = imagePath.split('.').pop()?.toLowerCase();
      const mime = extension === 'jpg' || extension === 'jpeg' ? 'image/jpeg' : extension === 'gif' ? 'image/gif' : extension === 'svg' ? 'image/svg+xml' : 'image/png';
      dataUrls.push(`data:${mime};base64,${await image.async('base64')}`);
    }
    if (dataUrls.length) output[sheetNames[index]] = dataUrls;
  }
  return output;
}

function readSheet(workbook: XLSX.WorkBook, name: string): WorkbookSheet {
  const sheet = workbook.Sheets[name];
  const range = XLSX.utils.decode_range(sheet['!ref'] ?? 'A1');
  const formulaCells: Record<string, string> = {};
  const rows = Array.from({ length: Math.min(range.e.r - range.s.r + 1, 5000) }, (_, rowOffset) =>
    Array.from({ length: Math.min(range.e.c - range.s.c + 1, 32) }, (_, colOffset) => {
      const cell = sheet[XLSX.utils.encode_cell({ r: range.s.r + rowOffset, c: range.s.c + colOffset })];
      if (!cell) return '';
      if (cell.f) formulaCells[`${rowOffset}:${colOffset}`] = `=${cell.f}`;
      if (cell.v !== undefined && cell.v !== null) return String(cell.w ?? cell.v);
      return cell.f ? `=${cell.f}` : '';
    }),
  );
  const formulas = Object.values(sheet).filter((cell) => typeof cell === 'object' && cell !== null && 'f' in cell).length;
  return { name, rows, formulas, formulaCells };
}

function numeric(value: string): number | null {
  let normalized = value.trim().replace(/\s/g, '');
  if (normalized.includes(',') && normalized.includes('.')) {
    normalized = normalized.lastIndexOf(',') > normalized.lastIndexOf('.')
      ? normalized.replace(/\./g, '').replace(',', '.')
      : normalized.replace(/,/g, '');
  } else if (normalized.includes(',')) {
    normalized = /,\d{1,2}(?:\D|$)/.test(normalized) ? normalized.replace(',', '.') : normalized.replace(/,/g, '');
  }
  if (!normalized || normalized.startsWith('=')) return null;
  const match = normalized.match(/^-?\d+(?:\.\d+)?(?:e[+-]?\d+)?/i);
  if (!match) return null;
  const result = Number(match[0]);
  return Number.isFinite(result) ? result : null;
}

function SimpleChart({ labels, values, kind }: { labels: string[]; values: number[]; kind: 'line' | 'bar' }) {
  const width = 820;
  const height = 270;
  const left = 52;
  const right = 18;
  const top = 18;
  const bottom = 42;
  const max = Math.max(...values, 0);
  const min = Math.min(...values, 0);
  const span = max - min || 1;
  const x = (index: number) => left + index * (width - left - right) / Math.max(1, values.length - 1);
  const y = (value: number) => top + (max - value) * (height - top - bottom) / span;
  const baseline = y(0);
  const path = values.map((value, index) => `${index ? 'L' : 'M'} ${x(index)} ${y(value)}`).join(' ');
  const barWidth = Math.max(4, (width - left - right) / Math.max(values.length, 1) * 0.64);
  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="h-64 w-full" role="img" aria-label="Grafik kolom data">
      {[0, 0.25, 0.5, 0.75, 1].map((step) => {
        const position = top + step * (height - top - bottom);
        const value = max - step * span;
        return <g key={step}><line x1={left} y1={position} x2={width - right} y2={position} stroke="#e2e8f0"/><text x={left - 8} y={position + 4} textAnchor="end" fill="#64748b" fontSize="10">{value.toLocaleString('id-ID', { maximumFractionDigits: 2 })}</text></g>;
      })}
      <line x1={left} y1={baseline} x2={width - right} y2={baseline} stroke="#94a3b8"/>
      {kind === 'line' ? <><path d={path} fill="none" stroke="#2563eb" strokeWidth="2.5"/>{values.map((value, index) => <circle key={index} cx={x(index)} cy={y(value)} r="3.5" fill="#2563eb"><title>{labels[index]}: {value}</title></circle>)}</> : values.map((value, index) => <rect key={index} x={x(index) - barWidth / 2} y={Math.min(y(value), baseline)} width={barWidth} height={Math.max(1, Math.abs(baseline - y(value)))} rx="2" fill="#3b82f6"><title>{labels[index]}: {value}</title></rect>)}
      {labels.map((label, index) => index % Math.max(1, Math.ceil(labels.length / 9)) === 0 && <text key={index} x={x(index)} y={height - 12} textAnchor="middle" fill="#64748b" fontSize="10">{label.slice(0, 13)}</text>)}
    </svg>
  );
}

export function EngineeringWorkbookTool() {
  const [sheets, setSheets] = useState<WorkbookSheet[]>([]);
  const [selectedSheet, setSelectedSheet] = useState('');
  const [fileName, setFileName] = useState('');
  const [embeddedImages, setEmbeddedImages] = useState<EmbeddedImages>({});
  const [headerRowChoice, setHeaderRowChoice] = useState(-1);
  const [error, setError] = useState('');
  const [dragging, setDragging] = useState(false);
  const [chartKind, setChartKind] = useState<'line' | 'bar'>('line');
  const [visibleRows, setVisibleRows] = useState(300);
  const [xColumn, setXColumn] = useState(-1);
  const [yColumn, setYColumn] = useState(-1);

  const openWorkbook = async (file?: File) => {
    if (!file) return;
    setError('');
    try {
      const workbook = XLSX.read(await file.arrayBuffer(), { type: 'array', cellFormula: true, cellText: true });
      const [parsed, images] = await Promise.all([
        Promise.resolve(workbook.SheetNames.map((name) => readSheet(workbook, name))),
        extractEmbeddedImages(file, workbook.SheetNames).catch(() => ({})),
      ]);
      setSheets(parsed);
      setEmbeddedImages(images);
      setSelectedSheet(parsed[0]?.name ?? '');
      setVisibleRows(300);
      setFileName(file.name);
      setHeaderRowChoice(-1);
      setXColumn(-1);
      setYColumn(-1);
    } catch {
      setError('File Excel tidak bisa dibaca. Coba unggah ulang file .xlsx atau .xls.');
      setSheets([]);
    }
  };

  const activeSheet = sheets.find((sheet) => sheet.name === selectedSheet);
  const detectedHeaderIndex = useMemo(() => {
    if (!activeSheet) return 0;
    let bestIndex = 0;
    let bestScore = -1;
    activeSheet.rows.forEach((row, index) => {
      const filled = row.filter((cell) => cell.trim()).length;
      if (filled > bestScore) { bestScore = filled; bestIndex = index; }
    });
    return bestIndex;
  }, [activeSheet]);
  const headerIndex = headerRowChoice < 0 ? detectedHeaderIndex : headerRowChoice;
  const headers = activeSheet?.rows[headerIndex]?.map((name, index) => name.trim() || `Kolom ${index + 1}`) ?? [];
  const dataRows = activeSheet?.rows.slice(headerIndex + 1).filter((row) => row.some((cell) => cell.trim())) ?? [];
  const autoXColumn = Math.max(0, headers.findIndex((header) => /besaran|parameter|item|nama|label/i.test(header)));
  const autoYColumn = Math.max(0, headers.map((_, col) => col).find((col) => dataRows.filter((row) => numeric(row[col] ?? '') !== null).length >= 2) ?? 0);
  const chartXColumn = xColumn < 0 ? autoXColumn : xColumn;
  const chartYColumn = yColumn < 0 ? autoYColumn : yColumn;
  const chartData = useMemo(() => {
    if (!dataRows.length || !headers.length) return [];
    return dataRows.map((row, index) => ({ label: row[chartXColumn] || `Baris ${index + 1}`, value: numeric(row[chartYColumn] ?? '') })).filter((point): point is { label: string; value: number } => point.value !== null).slice(0, 40);
  }, [dataRows, headers.length, chartXColumn, chartYColumn]);

  return (
    <section className="mx-auto max-w-6xl space-y-5">
      <header><h1 className="text-xl font-bold text-gray-900 sm:text-2xl">Buka Excel & Buat Grafik</h1><p className="mt-1 text-sm text-gray-500">Lihat semua sheet dalam workbook, cari angka, dan buat grafik tanpa mengubah file asli.</p></header>
      {!sheets.length ? <label onDragOver={(event) => { event.preventDefault(); setDragging(true); }} onDragLeave={() => setDragging(false)} onDrop={(event) => { event.preventDefault(); setDragging(false); void openWorkbook(event.dataTransfer.files[0]); }} className={`flex min-h-56 cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed bg-white p-8 text-center shadow-sm transition ${dragging ? 'border-blue-500 bg-blue-50' : 'border-gray-300 hover:border-blue-400'}`}>
        <FileSpreadsheet className="mb-3 text-blue-600" size={34}/><span className="text-base font-semibold text-gray-800">Tarik file Excel ke sini atau klik untuk memilih</span><span className="mt-1 text-sm text-gray-500">Membaca semua sheet dari .xlsx atau .xls di browser</span><input type="file" accept=".xlsx,.xls" className="sr-only" onChange={(event) => void openWorkbook(event.target.files?.[0])}/>
      </label> : <>
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-gray-200 bg-white p-4"><div className="flex items-center gap-3"><FileSpreadsheet className="text-emerald-600" size={24}/><div><p className="text-sm font-semibold text-gray-900">{fileName}</p><p className="text-xs text-gray-500">{sheets.length} sheet · {activeSheet?.formulas ?? 0} rumus · {Object.values(embeddedImages).reduce((sum, images) => sum + images.length, 0)} gambar</p></div></div><label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-gray-200 px-3 py-2 text-xs font-medium text-gray-700 hover:bg-gray-50"><Upload size={14}/> Ganti file<input type="file" accept=".xlsx,.xls" className="sr-only" onChange={(event) => void openWorkbook(event.target.files?.[0])}/></label></div>
        <div className="grid gap-4 lg:grid-cols-[minmax(220px,0.7fr)_minmax(0,2fr)]">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"><label className="space-y-1 text-xs font-semibold text-gray-600">Pilih sheet<select value={selectedSheet} onChange={(event) => { setSelectedSheet(event.target.value); setXColumn(-1); setYColumn(-1); setHeaderRowChoice(-1); setVisibleRows(300); }} className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm font-normal text-gray-800">{sheets.map((sheet) => <option key={sheet.name}>{sheet.name}</option>)}</select></label><label className="space-y-1 text-xs font-semibold text-gray-600">Baris judul<select value={headerRowChoice} onChange={(event) => { setHeaderRowChoice(Number(event.target.value)); setXColumn(-1); setYColumn(-1); }} className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm font-normal text-gray-800"><option value={-1}>Cari otomatis</option>{activeSheet?.rows.slice(0, 120).map((row, index) => row.some((cell) => cell.trim()) && <option key={index} value={index}>Baris {index + 1}: {row.filter(Boolean).slice(0, 2).join(' · ').slice(0, 45)}</option>)}</select></label><label className="space-y-1 text-xs font-semibold text-gray-600">Label grafik<select value={chartXColumn} onChange={(event) => setXColumn(Number(event.target.value))} className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm font-normal text-gray-800">{headers.map((header, index) => <option key={index} value={index}>{header}</option>)}</select></label><label className="space-y-1 text-xs font-semibold text-gray-600">Nilai grafik<select value={chartYColumn} onChange={(event) => setYColumn(Number(event.target.value))} className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm font-normal text-gray-800">{headers.map((header, index) => <option key={index} value={index}>{header}</option>)}</select></label></div>
        </div>
        <section className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm"><div className="mb-3 flex flex-wrap items-center justify-between gap-2"><div><h2 className="text-sm font-semibold text-gray-900">Grafik dari {selectedSheet}</h2><p className="text-xs text-gray-500">{chartData.length ? `${chartData.length} nilai angka ditampilkan` : 'Pilih kolom nilai yang berisi angka untuk membuat grafik.'}</p></div><div className="flex rounded-lg border border-gray-200 p-0.5"><button type="button" onClick={() => setChartKind('line')} className={`rounded-md px-2.5 py-1.5 text-xs ${chartKind === 'line' ? 'bg-blue-600 text-white' : 'text-gray-600'}`}>Garis</button><button type="button" onClick={() => setChartKind('bar')} className={`rounded-md px-2.5 py-1.5 text-xs ${chartKind === 'bar' ? 'bg-blue-600 text-white' : 'text-gray-600'}`}>Batang</button></div></div>{chartData.length ? <SimpleChart labels={chartData.map((point) => point.label)} values={chartData.map((point) => point.value)} kind={chartKind}/> : <div className="flex h-48 items-center justify-center rounded-lg bg-slate-50 text-sm text-gray-500">Belum ada pasangan data angka untuk digambar.</div>}</section>
        <section className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm"><div className="border-b border-gray-200 px-4 py-3"><h2 className="text-sm font-semibold text-gray-900">Isi sheet</h2><p className="text-xs text-gray-500">Pilih baris judul untuk tabel yang punya beberapa bagian. Bisa lanjut melihat semua baris.</p></div><div className="max-h-[520px] overflow-auto"><table className="min-w-full border-collapse text-xs"><thead className="sticky top-0 z-10 bg-gray-50"><tr><th className="sticky left-0 border-b border-r bg-gray-100 px-2 py-2 text-gray-400">#</th>{headers.map((header, index) => <th key={index} className="whitespace-nowrap border-b border-r px-3 py-2 text-left font-semibold text-gray-600">{header}</th>)}</tr></thead><tbody>{dataRows.slice(0, visibleRows).map((row, rowIndex) => <tr key={rowIndex} className="odd:bg-white even:bg-slate-50"><th className="sticky left-0 border-b border-r bg-gray-50 px-2 py-2 text-gray-400">{headerIndex + rowIndex + 2}</th>{headers.map((header, colIndex) => { const value = row[colIndex] ?? ''; return <td key={`${rowIndex}-${colIndex}`} title={activeSheet?.formulaCells[`${headerIndex + rowIndex + 1}:${colIndex}`]} className="max-w-72 border-b border-r px-3 py-2 text-gray-700">{value || <span className="text-gray-300">—</span>}</td>; })}</tr>)}</tbody></table></div>{dataRows.length > visibleRows && <button type="button" onClick={() => setVisibleRows((count) => count + 300)} className="w-full border-t border-gray-200 bg-white px-4 py-3 text-xs font-medium text-blue-700 hover:bg-blue-50">Tampilkan 300 baris lagi ({visibleRows} dari {dataRows.length})</button>}</section>
        {embeddedImages[selectedSheet]?.length ? <section className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm"><h2 className="mb-3 text-sm font-semibold text-gray-900">Gambar di sheet ({embeddedImages[selectedSheet].length})</h2><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{embeddedImages[selectedSheet].map((src, index) => <a key={src} href={src} target="_blank" rel="noreferrer" className="rounded-lg border border-gray-200 bg-slate-50 p-2"><img src={src} alt={`Gambar ${index + 1} dari ${selectedSheet}`} className="max-h-64 w-full object-contain"/><span className="mt-1 block text-center text-xs text-gray-500">Buka gambar {index + 1}</span></a>)}</div></section> : null}
      </>}
      {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      <p className="text-center text-xs text-gray-500">File dibaca lokal di perangkat. Nilai, rumus, dan gambar per sheet ditampilkan; grafik dibuat dari data pada sheet terpilih.</p>
    </section>
  );
}
