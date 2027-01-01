import { AlignmentType, BorderStyle, Document, Packer, PageOrientation, Paragraph, Table, TableCell, TableLayoutType, TableRow, TextRun, WidthType } from 'docx';
import Docxtemplater from 'docxtemplater';
import PizZip from 'pizzip';
import JSZip from 'jszip';
import { toTerbilang } from '../terbilang.mjs';
import { billingAddressLine, billingContacts, type BillingAddressBook } from './addresses';
import { datedWorkbook, validDate, type BillingRow, type BillingWorkbook } from './workbook';

export const DOCX_TYPE = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
export const documentKinds = ['billing', 'kwitansi', 'tanda-terima'] as const;
export type BillingKind = typeof documentKinds[number];
export type BillingIdentity = { company: string; city: string; signer: string; role: string; bank: string; period: string; description: string; notes: string };
export type BillingTemplates = Record<BillingKind, ArrayBuffer>;
export interface BillingMark { png: Uint8Array; width: number; height: number }

const word = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const rel = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const packageRel = 'http://schemas.openxmlformats.org/package/2006/relationships';
const contentType = 'http://schemas.openxmlformats.org/package/2006/content-types';
const drawing = 'http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing';
const requiredTags = ['Debitur', 'NomorInvoice', 'Tanggal', 'Jumlah'];
export const billingTags = [
  ...requiredTags, 'Terbilang', 'Klinik', 'PeriodeLayanan', 'Uraian', 'Alamat', 'Telepon',
  'Perusahaan', 'Kota', 'TanggalTerbit', 'Penandatangan', 'Jabatan', 'Rekening', 'RekeningRingkas', 'Catatan',
  'AlamatPenerbit', 'TeleponPenerbit', 'AlamatPenerima', 'TeleponPenerima',
  'CostCenter', 'JumlahPasien', 'Pajak', 'JatuhTempo',
  'Penagih', 'AlamatPenagih', 'TeleponPenagih', 'TeleponPenagihInternasional', 'EmailPenagih',
];

const mm = (size: number) => Math.round(size * 1440 / 25.4);
const p = (text: string, options: { bold?: boolean; size?: number; after?: number; before?: number; align?: typeof AlignmentType[keyof typeof AlignmentType] } = {}) =>
  new Paragraph({
    alignment: options.align,
    spacing: { before: options.before, after: options.after ?? 100 },
    children: [new TextRun({ text, font: 'Arial', bold: options.bold, size: options.size ?? 22 })],
  });

const cell = (width: number, text: string, bold = false) => new TableCell({
  width: { size: width, type: WidthType.DXA },
  children: text.split('\n').map((line) => p(line, { bold, size: 20, after: 0 })),
});

export async function starterTemplate(kind: BillingKind) {
  const receipt = kind === 'kwitansi';
  const invoice = kind === 'billing';
  const widths = [mm(9), mm(54), mm(37), mm(37), mm(39)];
  const table = new Table({
    width: { size: mm(176), type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    columnWidths: widths,
    margins: { top: 100, bottom: 100, left: 95, right: 95 },
    rows: [
      new TableRow({ children: ['No.', 'No. Faktur / Invoice', 'Tanggal', 'Jumlah (Rp)', 'Keterangan'].map((label, i) => cell(widths[i], label, true)) }),
      new TableRow({ children: ['1', '{NomorInvoice}', '{Tanggal}', '{Jumlah}', '{PeriodeLayanan}'].map((value, i) => cell(widths[i], value)) }),
      new TableRow({ children: [
        new TableCell({ columnSpan: 3, children: [p('Total', { bold: true, after: 0 })] }),
        cell(widths[3], '{Jumlah}', true), cell(widths[4], ''),
      ] }),
    ],
  });
  const invoiceTable = new Table({
    width: { size: mm(176), type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    columnWidths: [mm(127), mm(49)],
    margins: { top: 110, bottom: 110, left: 95, right: 95 },
    rows: [
      ['Keterangan', 'Total'],
      ['{Klinik} — {Debitur}\n{Uraian}\nJumlah peserta: {JumlahPasien}', '{Jumlah}'],
      ['Pajak tercatat', '{Pajak}'],
      ['Grand Total', '{Jumlah}'],
    ].map(([description, value], index) => new TableRow({
      children: [cell(mm(127), description, index === 0 || index === 3), cell(mm(49), value, index === 0 || index === 3)],
    })),
  });
  const right = AlignmentType.RIGHT;
  const signOff = [
    p('{TanggalTerbit}', { align: right, after: 50, before: 180 }),
    p('{@Bubuhan}', { align: right, after: 0 }),
    p('{Penandatangan}', { bold: true, align: right, after: 20 }),
    p('{Jabatan}', { align: right, size: 20 }),
  ];
  const document = new Document({
    styles: { default: { document: { run: { font: 'Arial', size: 22, color: '111111' } } } },
    sections: [{
      properties: { page: {
        size: receipt
          ? { width: mm(140), height: mm(210), orientation: PageOrientation.LANDSCAPE }
          : { width: mm(210), height: mm(297) },
        margin: { top: mm(13), bottom: mm(12), left: mm(17), right: mm(17) },
      } },
      children: [
        p('{Perusahaan}', { bold: true, size: 29, after: 45 }),
        p('{AlamatPenerbit}', { size: 19, after: 35 }),
        p('{TeleponPenerbit}', { size: 19, after: 140 }),
        new Paragraph({ border: { bottom: { style: BorderStyle.SINGLE, size: 8, color: '222222', space: 1 } } }),
        p(receipt ? 'KWITANSI PENAGIHAN' : invoice ? 'INVOICE' : 'TANDA TERIMA', {
          size: 31, bold: true, align: AlignmentType.CENTER, before: 200, after: 270,
        }),
        ...(receipt ? [
          p('No. {NomorInvoice}', { bold: true, align: right }),
          p('Sudah terima dari: {Debitur}'),
          p('Banyaknya uang: {Terbilang}'),
          p('Untuk pembayaran: {Uraian}'),
          p('Outlet: {Klinik}'),
          p('Jumlah: {Jumlah}', { bold: true, before: 60 }),
          p('{Rekening}', { size: 20 }),
          ...signOff,
        ] : invoice ? [
          p('Kepada Yth.', { after: 40 }),
          p('{Debitur}', { bold: true, after: 40 }),
          p('{AlamatPenerima}', { size: 20 }),
          p('No. Invoice: {NomorInvoice}', { bold: true, align: right }),
          p('Tanggal pembuatan: {Tanggal}', { align: right }),
          p('Jatuh tempo: {JatuhTempo}', { align: right, after: 200 }),
          invoiceTable,
          p('Terbilang: {Terbilang}', { bold: true, before: 200 }),
          p('{Rekening}', { size: 20, before: 200 }),
          p('Kontak penagihan', { bold: true, before: 100, after: 55 }),
          p('{Penagih}', { after: 45 }),
          p('{TeleponPenagih}', { size: 20, after: 45 }),
          p('{EmailPenagih}', { size: 20, after: 45 }),
          p('{AlamatPenagih}', { size: 20 }),
          ...signOff,
        ] : [
          p('Kepada Yth.'),
          p('{Debitur}', { bold: true, after: 55 }),
          p('{AlamatPenerima}', { size: 20, after: 40 }),
          p('{TeleponPenerima}', { size: 20, after: 210 }),
          p('Harap diterima faktur atau kwitansi tagihan berikut.', { after: 150 }),
          table,
          p('Diserahkan oleh', { align: right, before: 250, after: 0 }),
          ...signOff,
          p('Diterima oleh', { before: 255, after: 690 }),
          p('(........................................)'),
          p('{Catatan}', { size: 20, before: 190 }),
        ]),
      ],
    }],
  });
  return (await Packer.toBlob(document)).arrayBuffer();
}

const dateFormat = new Intl.DateTimeFormat('id-ID', { dateStyle: 'long', timeZone: 'UTC' });
const dateLabel = (value: string) => dateFormat.format(new Date(`${value}T00:00:00Z`));
function rupiah(value: number) {
  const digits = Number.isInteger(value) ? 0 : 2;
  return `Rp ${new Intl.NumberFormat('id-ID', { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(value)}`;
}

function compactBankAccount(bank: string) {
  const lines = bank.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  const account = lines.map((line) => /^no\.?\s*rek(?:ening)?\.?\s*:?\s*([0-9][0-9 .-]*)$/i.exec(line)?.[1]).find(Boolean);
  const bankName = lines.map((line) => /^(.+?)\s+cab(?:ang)?\.?\s+/i.exec(line)?.[1]).find(Boolean);
  return account && bankName ? `${bankName.trim()} - ${account.trim()}` : lines.join(' ');
}

function billingContactPhone(phone: string) {
  const match = /^(?:0|\+?62)(8\d{2})(\d{4})(\d{3,4})$/.exec(phone.replace(/[\s-]/g, ''));
  return match ? `+62 ${match[1]}-${match[2]}-${match[3]}` : phone;
}

export function billingValues(row: BillingRow, fallbackDate: string, identity: BillingIdentity, addresses?: BillingAddressBook) {
  const invoiceDate = row.date || fallbackDate;
  const date = dateLabel(invoiceDate);
  const fractionDigits = Number.isInteger(row.amount) ? 0 : 2;
  const words = toTerbilang(row.amount.toFixed(fractionDigits).replace('.', ','), { rupiah: true });
  const period = row.period || identity.period.trim();
  const { code, center, issuer, collector, profile, missingProfile } = billingContacts(addresses, row);
  if (missingProfile) throw new Error(`Master penagihan untuk cost center ${code} tidak ditemukan.`);
  if (center && ((center.issuerId && !addresses?.contacts?.has(center.issuerId)) || (center.collectorId && !collector))) {
    throw new Error(`Perbarui Buku Alamat untuk cost center ${code}. Kontak yang tersimpan tidak tersedia.`);
  }
  const recipient = addresses?.recipient(row.customer);
  const issuerAddress = issuer ? billingAddressLine(issuer) : row.address;
  const issuerPhone = issuer ? issuer.fields.phone ?? '' : row.phone;
  const collectorPhone = collector?.fields.phone ?? '';
  const bank = center?.bank || identity.bank.trim();
  const city = (profile && issuer?.fields.city) || identity.city.trim() || issuer?.fields.city || '';
  const termDays = center?.termDays;
  const due = row.dueDate || (termDays != null
    ? new Date(Date.parse(invoiceDate) + termDays * 86_400_000).toISOString().slice(0, 10) : '');
  return {
    ...row.fields, Debitur: row.customer, NomorInvoice: row.invoice, Tanggal: date, Jumlah: rupiah(row.amount),
    Terbilang: words.charAt(0).toUpperCase() + words.slice(1), Klinik: row.clinic,
    PeriodeLayanan: period,
    Uraian: row.description || identity.description?.trim() || (period ? `Pemeriksaan – ${period}` : 'Pemeriksaan'),
    CostCenter: code, JumlahPasien: row.patients, Pajak: row.tax === null ? '' : rupiah(row.tax),
    JatuhTempo: validDate(due) ? dateLabel(due) : '',
    Alamat: issuerAddress, Telepon: issuerPhone, Perusahaan: (profile && issuer?.fields.companyName) || identity.company.trim() || issuer?.fields.companyName || row.clinic,
    AlamatPenerbit: issuerAddress, TeleponPenerbit: issuerPhone,
    AlamatPenerima: billingAddressLine(recipient), TeleponPenerima: recipient?.fields.phone ?? '',
    Penagih: collector?.fields.pic || collector?.fields.companyName || '',
    AlamatPenagih: billingAddressLine(collector), TeleponPenagih: collectorPhone, TeleponPenagihInternasional: billingContactPhone(collectorPhone), EmailPenagih: collector?.fields.email ?? '',
    Kota: city, TanggalTerbit: [city, date].filter(Boolean).join(', '),
    Penandatangan: center?.signer || identity.signer.trim(), Jabatan: center?.role || identity.role.trim(), Rekening: bank, RekeningRingkas: compactBankAccount(bank),
    Catatan: identity.notes.trim(),
  };
}

export async function readMark(file: File): Promise<BillingMark> {
  if (!/\.(png|jpe?g)$/i.test(file.name) || file.size > 3 * 1024 * 1024) {
    throw new Error('Pilih gambar PNG atau JPG dengan ukuran maksimal 3 MB.');
  }
  const image = await createImageBitmap(file);
  try {
    const scale = Math.min(1, 330 / image.width, 160 / image.height);
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Gambar tidak bisa dibaca.');
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
    if (!blob) throw new Error('Gambar tidak bisa disiapkan.');
    const displayScale = Math.min(112 / image.width, 53 / image.height);
    return { png: new Uint8Array(await blob.arrayBuffer()), width: image.width * displayScale, height: image.height * displayScale };
  } finally {
    image.close();
  }
}

function readXml(zip: PizZip, path: string, fallback?: string) {
  const text = zip.file(path)?.asText() ?? fallback;
  if (!text) throw new Error('Struktur template Word tidak lengkap.');
  const parsed = new DOMParser().parseFromString(text, 'application/xml');
  if (parsed.querySelector('parsererror')) throw new Error('Struktur template Word tidak valid.');
  return parsed;
}

function imageRun(mark: BillingMark, id: string, docId: number) {
  const cx = Math.round(mark.width * 9525), cy = Math.round(mark.height * 9525);
  return `<w:r><w:drawing><wp:inline xmlns:wp="${drawing}">
    <wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="${docId}" name="Bubuhan ${docId}"/>
    <a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">
      <a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture">
        <pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture">
          <pic:nvPicPr><pic:cNvPr id="${docId}" name="Bubuhan ${docId}"/><pic:cNvPicPr/></pic:nvPicPr>
          <pic:blipFill><a:blip xmlns:r="${rel}" r:embed="${id}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>
          <pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr>
        </pic:pic>
      </a:graphicData>
    </a:graphic></wp:inline></w:drawing></w:r>`;
}

function embedMarks(zip: PizZip, marks: BillingMark[]) {
  const relsPath = 'word/_rels/document.xml.rels';
  const rels = readXml(zip, relsPath, `<Relationships xmlns="${packageRel}"/>`);
  const types = readXml(zip, '[Content_Types].xml');
  const source = readXml(zip, 'word/document.xml');
  let docId = Math.max(0, ...[...source.getElementsByTagNameNS(drawing, 'docPr')].map((entry) => Number(entry.getAttribute('id')) || 0));
  const runs = marks.map((mark) => {
    const suffix = crypto.randomUUID();
    const id = `rIdBilling${suffix}`;
    const target = `media/billing-${suffix}.png`;
    const relationship = rels.createElementNS(packageRel, 'Relationship');
    relationship.setAttribute('Id', id);
    relationship.setAttribute('Type', `${rel}/image`);
    relationship.setAttribute('Target', target);
    rels.documentElement.append(relationship);
    const type = types.createElementNS(contentType, 'Override');
    type.setAttribute('PartName', `/word/${target}`);
    type.setAttribute('ContentType', 'image/png');
    types.documentElement.append(type);
    zip.file(`word/${target}`, mark.png);
    return imageRun(mark, id, ++docId);
  });
  const serializer = new XMLSerializer();
  zip.file(relsPath, serializer.serializeToString(rels));
  zip.file('[Content_Types].xml', serializer.serializeToString(types));
  return runs.join('<w:r><w:t xml:space="preserve">  </w:t></w:r>');
}

export function renderBillingDocument(template: ArrayBuffer, values: Record<string, string>, marks: BillingMark[] = []) {
  const zip = new PizZip(template);
  const tags = new Set<string>();
  let anchors = 0;
  const unsupported = new Set<string>();
  const doc = new Docxtemplater(zip, {
    linebreaks: true, errorLogging: false,
    modules: [{
      name: 'BillingTags',
      postparse(parts, options: unknown) {
        const { filePath } = options as { filePath: string };
        for (const part of parts) {
          if (part.type !== 'placeholder') continue;
          const name = part.value.trim();
          if (part.module === 'rawxml' && name === 'Bubuhan' && filePath === 'word/document.xml') anchors++;
          else if (!part.module && Object.hasOwn(values, name)) tags.add(name);
          else unsupported.add(name);
        }
        return parts;
      },
    }],
    parser: (tag) => ({ get: (scope: Record<string, string>) => Object.hasOwn(scope, tag.trim()) ? scope[tag.trim()] : '' }),
  });
  if (unsupported.size) throw new Error(`Tag Word tidak didukung: ${[...unsupported].join(', ')}.`);
  if (tags.has('TanggalTerbit')) tags.add('Tanggal');
  const missing = requiredTags.filter((tag) => !tags.has(tag));
  if (missing.length) throw new Error(`Lengkapi tag template Word: ${missing.map((tag) => `{${tag}}`).join(' ')}.`);
  if (anchors > 1 || (marks.length && !anchors)) {
    throw new Error('Tempatkan satu tag {@Bubuhan} pada paragraf tersendiri di isi template Word.');
  }
  const runs = marks.length ? embedMarks(zip, marks) : '';
  const Bubuhan = `<w:p xmlns:w="${word}"><w:pPr><w:spacing w:before="0" w:after="20"/><w:jc w:val="right"/></w:pPr>${runs || '<w:r><w:t xml:space="preserve"> </w:t></w:r>'}</w:p>`;
  doc.render({ ...values, Bubuhan });
  return doc.getZip().generate({ type: 'arraybuffer', compression: 'DEFLATE' });
}

export async function readTemplate(file: File) {
  if (!/\.docx$/i.test(file.name) || file.size > 2 * 1024 * 1024) {
    throw new Error('Pilih template Word (.docx) dengan ukuran maksimal 2 MB.');
  }
  return file.arrayBuffer();
}

export async function billingArchive(options: {
  workbook: BillingWorkbook;
  sheet: BillingWorkbook['sheets'][number];
  rows: BillingRow[];
  date: string;
  identity: BillingIdentity;
  addresses?: BillingAddressBook;
  templates: BillingTemplates;
  marks: BillingMark[];
  progress: (done: number) => void;
}) {
  const { workbook, sheet, rows, date, identity, addresses, templates, marks, progress } = options;
  if (rows.length > 500) throw new Error('Maksimal 500 invoice per ZIP.');
  const zip = new JSZip();
  for (const [index, row] of rows.entries()) {
    const label = row.invoice.replace(/[<>:"/\\|?*\x00-\x1f]+/g, '-').slice(0, 70).replace(/[. ]+$/, '') || 'invoice';
    const prefix = `${String(index + 1).padStart(3, '0')}_${label}`;
    const values = billingValues(row, date, identity, addresses);
    for (const kind of documentKinds) {
      try {
        zip.file(`${prefix}/${kind}.docx`, renderBillingDocument(templates[kind], values, marks));
      } catch (error) {
        throw new Error(`Baris ${row.rowIndex + 1}, ${kind}: ${error instanceof Error ? error.message : String(error)}`);
      }
    }
    if (index % 4 === 0 || index === rows.length - 1) {
      progress(index + 1);
      await new Promise<void>((resolve) => setTimeout(resolve, 0));
    }
  }
  zip.file('kertas-kerja-bertanggal.xlsx', await datedWorkbook(workbook, sheet, rows, date));
  return zip.generateAsync({ type: 'arraybuffer', compression: 'STORE' });
}
