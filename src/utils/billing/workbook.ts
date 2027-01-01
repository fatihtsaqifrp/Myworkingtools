import JSZip from 'jszip';
import * as XLSX from 'xlsx';

const SHEET_NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const REL_NS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';

const aliases = {
  customer: ['debitur', 'nama debitur', 'nama pelanggan', 'pelanggan'],
  invoice: ['nomor invoice', 'no invoice', 'nomor faktur', 'no faktur'],
  amount: ['total invoice', 'total tagihan', 'jumlah rp', 'jumlah'],
  date: ['tanggal invoice', 'tanggal faktur', 'tanggal tagihan', 'tanggal'],
  clinic: ['nama klinik', 'klinik', 'outlet'],
  center: ['cost center', 'cost centre', 'kode cost center', 'kode cost centre', 'kode klinik'],
  due: ['jatuh tempo', 'tanggal jatuh tempo', 'due date'],
  patients: ['jumlah pasien', 'jumlah peserta'],
  tax: ['pajak', 'ppn'],
  month: ['bulan layanan', 'bulan pelayanan'],
  year: ['tahun pelayanan', 'tahun layanan'],
  address: ['alamat'],
  phone: ['telp', 'telepon'],
  description: ['uraian pembayaran', 'untuk pembayaran', 'deskripsi pembayaran', 'keterangan pembayaran', 'uraian'],
};

export interface BillingRow {
  rowIndex: number;
  customer: string;
  invoice: string;
  amount: number;
  date: string;
  clinic: string;
  costCenter: string;
  dueDate: string;
  patients: string;
  tax: number | null;
  period: string;
  description: string;
  address: string;
  phone: string;
  fields: Record<string, string>;
}

interface BillingSheet {
  name: string;
  headerRow: number;
  dateColumn: number;
  hasDateColumn: boolean;
  headers: string[];
  rows: BillingRow[];
  skipped: number[];
}

export interface BillingWorkbook {
  bytes: ArrayBuffer;
  date1904: boolean;
  sheets: BillingSheet[];
}

const headerKey = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const pad = (value: number) => String(value).padStart(2, '0');
const iso = (year: number, month: number, day: number) => `${year}-${pad(month)}-${pad(day)}`;

export function validDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value < '1900-01-01' || value > '9999-12-31') return false;
  const time = Date.parse(value);
  return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === value;
}

export function todayInJakarta() {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts();
  const get = (type: string) => parts.find((part) => part.type === type)?.value;
  return `${get('year')}-${get('month')}-${get('day')}`;
}

function readDate(value: unknown, date1904: boolean): string {
  if (typeof value === 'number') {
    const date = XLSX.SSF.parse_date_code(value, { date1904 });
    return date ? iso(date.y, date.m, date.d) : '';
  }
  const text = String(value ?? '').trim();
  const local = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(text);
  return local ? iso(Number(local[3]), Number(local[2]), Number(local[1])) : text;
}

function inspectSheet(name: string, sheet: XLSX.WorkSheet, date1904: boolean): BillingSheet | null {
  if (!sheet['!ref']) return null;
  const range = XLSX.utils.decode_range(sheet['!ref']);
  const valueAt = (r: number, c: number): XLSX.CellObject | undefined =>
    c < 0 ? undefined : sheet[XLSX.utils.encode_cell({ r, c })];
  const text = (r: number, c: number) => {
    const cell = valueAt(r, c);
    return cell?.t === 'e' ? '' : String(cell?.w ?? cell?.v ?? '').trim();
  };
  for (let headerRow = range.s.r; headerRow <= Math.min(range.e.r, range.s.r + 29); headerRow++) {
    const headers = Array.from({ length: range.e.c + 1 }, (_, column) => text(headerRow, column));
    const keys = headers.map(headerKey);
    const column = (field: keyof typeof aliases) =>
      aliases[field].map((alias) => keys.indexOf(alias)).find((index) => index >= 0) ?? -1;
    const customer = column('customer'), invoice = column('invoice'), amount = column('amount');
    if ([customer, invoice, amount].some((index) => index < 0)) continue;
    if (range.e.r - headerRow > 20_000 || range.e.c - range.s.c >= 500) {
      throw new Error('Maksimal 20.000 baris dan 500 kolom per sheet kertas kerja.');
    }
    const date = column('date');
    const rows: BillingRow[] = [];
    const skipped: number[] = [];
    const seen = new Set<string>();
    const duplicates = new Set<string>();
    const clinic = column('clinic'), month = column('month'), year = column('year');
    const address = column('address'), phone = column('phone'), description = column('description');
    const center = column('center'), due = column('due'), patients = column('patients'), tax = column('tax');
    for (let rowIndex = headerRow + 1; rowIndex <= range.e.r; rowIndex++) {
      const debtor = text(rowIndex, customer), number = text(rowIndex, invoice);
      if (!debtor && !number) continue;
      const rawAmount = valueAt(rowIndex, amount);
      const total = rawAmount?.t === 'n' ? Number(rawAmount.v) : Number.NaN;
      const dateCell = valueAt(rowIndex, date);
      const dateText = readDate(dateCell?.v, date1904);
      const dueCell = valueAt(rowIndex, due);
      const dueDate = readDate(dueCell?.v, date1904);
      const taxCell = valueAt(rowIndex, tax);
      if (number) {
        if (seen.has(number)) duplicates.add(number);
        seen.add(number);
      }
      if (!debtor || !number || !Number.isFinite(total) || total < 0 || total >= 1e15
        || Math.abs(total - Number(total.toFixed(2))) > 0.000001
        || dueCell?.t === 'e' || (dueDate && !validDate(dueDate))
        || dateCell?.t === 'e' || (dateText ? !validDate(dateText) : Boolean(dateCell?.f))) {
        skipped.push(rowIndex + 1);
        continue;
      }
      rows.push({
        rowIndex, customer: debtor, invoice: number, amount: total, date: dateText,
        clinic: text(rowIndex, clinic), costCenter: text(rowIndex, center), dueDate,
        patients: text(rowIndex, patients),
        tax: taxCell?.t === 'n' && Number.isFinite(taxCell.v) ? Number(taxCell.v) : null,
        period: [text(rowIndex, month), text(rowIndex, year)].filter(Boolean).join(' '),
        address: text(rowIndex, address), phone: text(rowIndex, phone), description: text(rowIndex, description),
        fields: Object.fromEntries(headers.flatMap((name, index) => name ? [[name, text(rowIndex, index)]] : [])),
      });
    }
    const uniqueRows = rows.filter((row) => {
      if (!duplicates.has(row.invoice)) return true;
      skipped.push(row.rowIndex + 1);
      return false;
    });
    if (date < 0 && range.e.c >= 16_383) throw new Error('Sheet tidak memiliki ruang untuk kolom Tanggal Invoice.');
    return {
      name, headerRow, dateColumn: date >= 0 ? date : range.e.c + 1, hasDateColumn: date >= 0,
      headers: headers.filter(Boolean), rows: uniqueRows, skipped: skipped.sort((a, b) => a - b),
    };
  }
  return null;
}

export async function readBillingWorkbook(file: File): Promise<BillingWorkbook> {
  if (!/\.xlsx$/i.test(file.name) || file.size > 25 * 1024 * 1024) {
    throw new Error('Pilih kertas kerja Excel (.xlsx) dengan ukuran maksimal 25 MB.');
  }
  const bytes = await file.arrayBuffer();
  const workbook = XLSX.read(bytes);
  const date1904 = Boolean(workbook.Workbook?.WBProps?.date1904);
  const sheets = workbook.SheetNames.flatMap((name) => {
    const sheet = inspectSheet(name, workbook.Sheets[name], date1904);
    return sheet ? [sheet] : [];
  });
  if (!sheets.length) throw new Error('Kolom Debitur, Nomor Invoice, dan Total Invoice atau Total tagihan tidak ditemukan.');
  return { bytes, date1904, sheets };
}

async function xmlPart(zip: JSZip, path: string) {
  const file = zip.file(path);
  if (!file) throw new Error('Bagian kertas kerja Excel tidak ditemukan.');
  const doc = new DOMParser().parseFromString(await file.async('string'), 'application/xml');
  if (doc.querySelector('parsererror')) throw new Error('Format internal kertas kerja Excel tidak valid.');
  return doc;
}

function relatedPart(rels: Document, attribute: string, value: string) {
  const relation = [...rels.documentElement.children].find((entry) => entry.getAttribute(attribute) === value);
  const target = relation?.getAttribute('Target');
  if (!target || relation?.getAttribute('TargetMode') === 'External') return '';
  const url = new URL(target, 'https://workbook.invalid/xl/workbook.xml');
  return url.origin === 'https://workbook.invalid' ? decodeURIComponent(url.pathname.slice(1)) : '';
}

function putCell(sheet: Document, row: Element, rowIndex: number, column: number) {
  const address = XLSX.utils.encode_cell({ r: rowIndex, c: column });
  const next = [...row.children].find((cell) => cell.localName === 'c'
    && XLSX.utils.decode_cell(cell.getAttribute('r') ?? '').c >= column);
  if (next?.getAttribute('r') === address) return next;
  const cell = sheet.createElementNS(SHEET_NS, 'c');
  row.removeAttribute('spans');
  cell.setAttribute('r', address);
  row.insertBefore(cell, next ?? [...row.children].find((child) => child.localName !== 'c') ?? null);
  return cell;
}

export async function datedWorkbook(workbook: BillingWorkbook, sheet: BillingSheet, rows: BillingRow[], fallbackDate: string) {
  if (!validDate(fallbackDate) || (workbook.date1904 && fallbackDate < '1904-01-01')) {
    throw new Error('Tanggal tidak dapat disimpan dengan sistem tanggal kertas kerja ini.');
  }
  const pending = rows.filter((row) => !row.date);
  if (!pending.length) return workbook.bytes;
  const zip = await JSZip.loadAsync(workbook.bytes);
  const [book, rels] = await Promise.all([xmlPart(zip, 'xl/workbook.xml'), xmlPart(zip, 'xl/_rels/workbook.xml.rels')]);
  const definition = [...book.getElementsByTagNameNS(SHEET_NS, 'sheet')].find((entry) => entry.getAttribute('name') === sheet.name);
  const id = definition?.getAttributeNS(REL_NS, 'id') ?? '';
  const path = relatedPart(rels, 'Id', id);
  const sheetXml = await xmlPart(zip, path);
  const rowsByNumber = new Map([...sheetXml.getElementsByTagNameNS(SHEET_NS, 'row')].map((row) => [Number(row.getAttribute('r')) - 1, row]));
  const serializer = new XMLSerializer();
  const stylePath = relatedPart(rels, 'Type', `${REL_NS}/styles`);
  let styleIndex: number | undefined;
  if (stylePath) {
    const styles = await xmlPart(zip, stylePath);
    const xfs = styles.getElementsByTagNameNS(SHEET_NS, 'cellXfs')[0];
    if (xfs) {
      styleIndex = xfs.children.length;
      const xf = styles.createElementNS(SHEET_NS, 'xf');
      for (const [name, value] of Object.entries({ numFmtId: '14', fontId: '0', fillId: '0', borderId: '0', xfId: '0', applyNumberFormat: '1' })) {
        xf.setAttribute(name, value);
      }
      xfs.append(xf);
      xfs.setAttribute('count', String(xfs.children.length));
      zip.file(stylePath, serializer.serializeToString(styles));
    }
  }
  if (!sheet.hasDateColumn) {
    const header = rowsByNumber.get(sheet.headerRow);
    if (!header) throw new Error('Baris judul kertas kerja tidak ditemukan.');
    const cell = putCell(sheetXml, header, sheet.headerRow, sheet.dateColumn);
    cell.setAttribute('t', 'inlineStr');
    const inline = sheetXml.createElementNS(SHEET_NS, 'is');
    const text = sheetXml.createElementNS(SHEET_NS, 't');
    text.textContent = 'Tanggal Invoice';
    inline.append(text);
    cell.replaceChildren(inline);
    const dimension = sheetXml.getElementsByTagNameNS(SHEET_NS, 'dimension')[0];
    const reference = dimension?.getAttribute('ref');
    if (reference) {
      const range = XLSX.utils.decode_range(reference);
      range.e.c = Math.max(range.e.c, sheet.dateColumn);
      dimension.setAttribute('ref', XLSX.utils.encode_range(range));
    }
  }
  const epoch = workbook.date1904 ? '1904-01-01' : fallbackDate < '1900-03-01' ? '1899-12-31' : '1899-12-30';
  const serial = (Date.parse(fallbackDate) - Date.parse(epoch)) / 86_400_000;
  for (const { rowIndex } of pending) {
    const row = rowsByNumber.get(rowIndex);
    if (!row) throw new Error(`Baris ${rowIndex + 1} tidak ditemukan di kertas kerja.`);
    const cell = putCell(sheetXml, row, rowIndex, sheet.dateColumn);
    const value = sheetXml.createElementNS(SHEET_NS, 'v');
    if (styleIndex === undefined) {
      cell.setAttribute('t', 'd');
      value.textContent = `${fallbackDate}T00:00:00Z`;
    } else {
      cell.setAttribute('t', 'n');
      cell.setAttribute('s', String(styleIndex));
      value.textContent = String(serial);
    }
    cell.replaceChildren(value);
  }
  zip.file(path, serializer.serializeToString(sheetXml));
  return zip.generateAsync({ type: 'arraybuffer', compression: 'DEFLATE' });
}

export async function starterWorkbook(outlets: readonly { code: string; clinic: string }[], rowsPerOutlet: number): Promise<ArrayBuffer> {
  const columns = [
    ['Cost Center', 18], ['Nama Klinik', 50], ['Debitur', 45], ['Nomor Invoice', 26],
    ['Jumlah Pasien', 16], ['Total Invoice', 19], ['Bulan Layanan', 18], ['Tahun Pelayanan', 18],
    ['Pajak', 16], ['Uraian Pembayaran', 44], ['Tanggal Invoice', 18], ['Jatuh Tempo', 18],
  ] as const;
  const rows = outlets.flatMap(({ code, clinic }) => Array.from({ length: rowsPerOutlet }, () => [code, clinic]));
  const sheet = XLSX.utils.aoa_to_sheet([columns.map(([header]) => header), ...rows]);
  sheet['!cols'] = columns.map(([, wch]) => ({ wch }));
  sheet['!autofilter'] = { ref: XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: rows.length, c: columns.length - 1 } }) };
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, sheet, 'Penagihan');

  const zip = await JSZip.loadAsync(XLSX.write(workbook, { bookType: 'xlsx', type: 'array' }));
  const sheetPath = 'xl/worksheets/sheet1.xml';
  const sheetXml = await xmlPart(zip, sheetPath);
  const styles = await xmlPart(zip, 'xl/styles.xml');
  const fonts = styles.getElementsByTagNameNS(SHEET_NS, 'fonts')[0];
  const cellFormats = styles.getElementsByTagNameNS(SHEET_NS, 'cellXfs')[0];
  if (!fonts?.firstElementChild || !cellFormats?.firstElementChild) throw new Error('Gaya kertas kerja tidak tersedia.');
  const boldFont = fonts.firstElementChild.cloneNode(true) as Element;
  boldFont.prepend(styles.createElementNS(SHEET_NS, 'b'));
  const headerFormat = cellFormats.firstElementChild.cloneNode(true) as Element;
  headerFormat.setAttribute('fontId', String(fonts.childElementCount));
  headerFormat.setAttribute('applyFont', '1');
  const headerStyle = String(cellFormats.childElementCount);
  fonts.append(boldFont);
  cellFormats.append(headerFormat);
  fonts.setAttribute('count', String(fonts.childElementCount));
  cellFormats.setAttribute('count', String(cellFormats.childElementCount));
  const headerRow = sheetXml.getElementsByTagNameNS(SHEET_NS, 'row')[0];
  for (const cell of headerRow.children) cell.setAttribute('s', headerStyle);

  const view = sheetXml.getElementsByTagNameNS(SHEET_NS, 'sheetView')[0];
  if (view) {
    const pane = sheetXml.createElementNS(SHEET_NS, 'pane');
    pane.setAttribute('state', 'frozen');
    pane.setAttribute('ySplit', '1');
    pane.setAttribute('topLeftCell', 'A2');
    pane.setAttribute('activePane', 'bottomLeft');
    view.prepend(pane);
  }
  const serializer = new XMLSerializer();
  zip.file(sheetPath, serializer.serializeToString(sheetXml));
  zip.file('xl/styles.xml', serializer.serializeToString(styles));
  return zip.generateAsync({ type: 'arraybuffer', compression: 'DEFLATE' });
}
