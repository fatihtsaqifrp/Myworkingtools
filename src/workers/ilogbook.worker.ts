import { checkLabels, diagnosisFields } from '../utils/ilogbook-master';
import JSZip from 'jszip';
import * as XLSX from 'xlsx';
const workerScope = self as unknown as { postMessage(message: unknown, transfer?: Transferable[]): void };

type Row = Record<string, string>;
type RequestMessage = { id: number; type: 'load'; buffer: ArrayBuffer } | { id: number; type: 'appendMany'; sheet: string; rows: Row[] } | { id: number; type: 'preview'; sheet: string; number: number } | { id: number; type: 'export' };
let workbook: XLSX.WorkBook | null = null;

const REQUIRED: Record<string, string[]> = {
  RS_UKP: ['tanggal_pelayanan', 'no_rekam_medis'],
  PKM_UKP: ['tanggal_pelayanan', 'no_rekam_medis'],
  RS_TM: ['tanggal_pelayanan', 'no_rekam_medis'],
  PKM_TM: ['tanggal_pelayanan', 'no_rekam_medis'],
  PKM_UKM: ['tanggal_pelayanan', 'judul'],
};

let original: ArrayBuffer;
const corrections = new Map<string, Map<string, string>>();
const additions = new Map<string, Map<number, string[]>>();

// Only replace cells inside the template's formatted rows. Rebuilding the whole
// workbook with SheetJS discards dropdown validation and unhides helper columns.
async function exportFile(book: XLSX.WorkBook): Promise<ArrayBuffer> {
  if (!additions.size && !corrections.size) return original.slice(0);
  const fallback = () => XLSX.write(book, { type: 'array', bookType: 'xlsx', compression: true }) as ArrayBuffer;
  if (new Uint8Array(original)[0] !== 80) return fallback();
  const zip = await JSZip.loadAsync(original);
  const meta = await zip.file('xl/workbook.xml')?.async('string');
  const rels = await zip.file('xl/_rels/workbook.xml.rels')?.async('string');
  for (const name of new Set([...additions.keys(), ...corrections.keys()])) {
    const rows = additions.get(name) ?? new Map<number, string[]>();
    const edits = corrections.get(name);
    const tag = meta?.match(new RegExp(`<sheet [^>]*name="${name}"[^>]*>`))?.[0];
    const id = tag?.match(/r:id="(rId\d+)"/)?.[1];
    const target = id && rels?.match(new RegExp(`<Relationship [^>]*Id="${id}"[^>]*>`))?.[0].match(/Target="([^"]+)"/)?.[1];
    if (!target) return fallback();
    const path = target.startsWith('/') ? target.slice(1) : 'xl/' + target;
    let xml = await zip.file(path)?.async('string');
    if (!xml) return fallback();
    if (edits) {
      let pending = edits.size;
      xml = xml.replace(/<c\b([^>]*?\br="([A-Z]+\d+)"[^>]*?)>(?:(?!<c\b)[\s\S])*?<\/c>/g, (cell, attrs, address) => {
        const value = edits.get(address);
        if (value === undefined) return cell;
        pending--;
        const text = value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
        return `<c${attrs.replace(/\st="[^"]*"/, '')} t="inlineStr"><is><t>${text}</t></is></c>`;
      });
      if (pending) return fallback();
    }
    let remaining = rows.size;
    const updated = xml.replace(/<row\b[^>]* r="(\d+)"[^>]*>[\s\S]*?<\/row>/g, (line, index) => {
      const values = rows.get(Number(index));
      if (!values) return line;
      let count = 0;
      const result = line.replace(/<c r="([A-Z]+)\d+"([^>]*?) t="n"><\/c>/g, (cell: string, col: string, attrs: string) => {
        const value = values[XLSX.utils.decode_col(col)];
        if (!value) return cell;
        count++;
        const text = value.replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
        return `<c r="${col}${index}"${attrs} t="inlineStr"><is><t xml:space="preserve">${text}</t></is></c>`;
      });
      if (count === values.filter(Boolean).length) remaining--;
      return result;
    });
    if (remaining) return fallback();
    zip.file(path, updated);
  }
  return zip.generateAsync({ type: 'arraybuffer', compression: 'DEFLATE' });
}

function load(buffer: ArrayBuffer) {
  original = buffer;
  additions.clear();
  corrections.clear();
  const log: string[] = [];
  workbook = XLSX.read(buffer, { type: 'array', cellDates: true });
  const codebook: Record<string, string[]> = {};
  const codebookSheet = workbook.Sheets.CODEBOOK;
  if (codebookSheet) {
    for (const row of XLSX.utils.sheet_to_json<Record<string, unknown>>(codebookSheet, { defval: '' })) {
      for (const [key, value] of Object.entries(row)) {
        const text = String(value ?? '').trim();
        if (text) (codebook[key] ??= []).push(text);
      }
    }
  }
  const aliases: Record<string, string> = {
    jenis_tindakan: 'Jenis tindakan', sumber_data: 'Sumber data', jenis_kelamin: 'Jenis kelamin',
    kategori_pasien: 'Kategori pasien', kategori_kasus: 'Kategori kasus', status_rujukan: 'Status rujukan',
    tindakan_medis: 'Tindakan medis', kategori: 'Kategori UKM', tipe_kegiatan: 'Tipe kegiatan',
    jenis_iks: 'Jenis IKS', jenis_ukbm: 'Jenis UKBM', tema_penyuluhan: 'Tema penyuluhan', sasaran: 'Sasaran',
  };
  for (const [field, label] of Object.entries(aliases)) if (codebook[label]) codebook[field] = codebook[label];
  delete codebook.diagnosis;
  delete codebook.diagnosis_banding;
  const sheets = Object.keys(REQUIRED).filter((name) => workbook?.Sheets[name]).map((name) => {
    const rows = XLSX.utils.sheet_to_json<unknown[]>(workbook!.Sheets[name], { header: 1, defval: '' });
    const headers = (rows[0] ?? []).map((header) => String(header ?? '').trim());
    const numbers: number[] = [];
    headers.forEach((key, col) => {
      if (!diagnosisFields.some(field => field === key)) return;
      rows.slice(1).forEach((values, i) => {
        const raw = String(values[col] ?? '');
        if (!raw.trim()) return;
        const { row, rejected } = checkLabels({ [key]: raw });
        if (!rejected.length) return;
        for (const label of rejected) log.push(`${name} · Baris ${i + 2} · ${label} dilewati (di luar MASTER_ICD10)`);
        const address = XLSX.utils.encode_cell({r: i + 1, c: col});
        workbook!.Sheets[name][address] = {t: 's', v: row[key]};
        if (!corrections.has(name)) corrections.set(name, new Map());
        corrections.get(name)!.set(address, row[key]);
      });
    });
    rows.slice(1).forEach((row, index) => {
      if (headers.some((key, col) => key && String(row[col] ?? '').trim())) numbers.push(index + 2);
    });
    const referral = headers.indexOf('status_rujukan');
    const missingReferrals = name.endsWith('_UKP') ? numbers.filter(n => /^-?$/.test(String(rows[n-1][referral] ?? '').trim())) : [];
    return { name, missingReferrals, headers: headers.filter(Boolean), numbers, entries: numbers.length, required: REQUIRED[name] };
  });
  return { sheets, codebook, log };
}

self.onmessage = async (event: MessageEvent<RequestMessage>) => {
  const { id } = event.data;
  try {
    if (event.data.type === 'load') {
      self.postMessage({ id, ok: true, result: load(event.data.buffer) });
      return;
    }
    if (!workbook) throw new Error('Muat workbook terlebih dahulu.');
    if (event.data.type === 'preview') {
      const { sheet, number } = event.data;
      const ws = workbook.Sheets[sheet];
      if (!ws || !REQUIRED[sheet] || !Number.isInteger(number) || number < 2) throw new Error('Pilih baris data mulai dari 2.');
      const row: Row = {};
      const last = XLSX.utils.decode_range(ws['!ref'] || 'A1').e.c;
      for (let c = 0; c <= last; c++) {
        const key = String(ws[XLSX.utils.encode_cell({r: 0, c})]?.v ?? '').trim();
        const cell = ws[XLSX.utils.encode_cell({r: number - 1, c})];
        if (!key || cell?.v == null) continue; // Skip hidden lookup lists.
        const value = cell.v instanceof Date ? XLSX.SSF.format('yyyy-mm-dd', cell.v) : XLSX.utils.format_cell(cell);
        if (value.trim()) row[key] = value;
      }
      self.postMessage({ id, ok: true, result: row });
      return;
    }
    if (event.data.type === 'appendMany') {
      const { sheet, rows: drafts } = event.data;
      const ws = workbook.Sheets[sheet];
      if (!ws || !REQUIRED[sheet]) throw new Error('Sheet logbook tidak ditemukan.');
      const rows = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, defval: '' });
      const headers = (rows[0] ?? []).map((value) => String(value ?? '').trim());
      if (!headers.length) throw new Error('Header sheet kosong.');
      const outputs = drafts.map(draft => {
        const { row } = checkLabels(draft);
        const missing = REQUIRED[sheet].filter((key) => !String(row[key] ?? '').trim());
        if (missing.length) throw new Error(`Field wajib belum terisi: ${missing.join(', ')}.`);
        const date = row.tanggal_pelayanan;
        if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(date)) || new Date(date).toISOString().slice(0, 10) !== date) {
          throw new Error('Tanggal pelayanan harus valid dalam format YYYY-MM-DD.');
        }
        return headers.map((header) => row[header] ?? '');
      });
      let lastDataRow = 0;
      rows.slice(1).forEach((values, index) => {
        if (headers.some((header, column) => header && String(values[column] ?? '').trim())) lastDataRow = index + 1;
      });
      if (!additions.has(sheet)) additions.set(sheet, new Map());
      const numbers = outputs.map((output, index) => {
        const number = lastDataRow + 2 + index;
        additions.get(sheet)!.set(number, output);
        output.forEach((value, c) => {
          if (value) ws[XLSX.utils.encode_cell({ r: number - 1, c })] = { t: 's', v: value };
        });
        return number;
      });
      const range = XLSX.utils.decode_range(ws['!ref']!);
      range.e.r = Math.max(range.e.r, lastDataRow + outputs.length);
      ws['!ref'] = XLSX.utils.encode_range(range);
      self.postMessage({ id, ok: true, result: { numbers } });
      return;
    }
    const data = await exportFile(workbook);
    workerScope.postMessage({ id, ok: true, result: data }, [data]);
  } catch (error) {
    self.postMessage({ id, ok: false, error: error instanceof Error ? error.message : 'Pemrosesan workbook gagal.' });
  }
};
