import * as XLSX from 'xlsx';
import { ADDRESS_FIELDS, addressKey, normalize, type Address, type AddressField, type AddressFile, type Role, type Source } from './model.ts';

const marker = /^\s*(kepada[\s.]*yth|y\s*\.?\s*t\s*\.?\s*h|dari)(?=\s|[.:;–—-]|$)\s*[.:;–—-]*\s*/iu;
const labelledFields: [AddressField, RegExp][] = [
  ['attention', /^(?:u\s*\.?\s*p\.?|attn\.?|attention)(?:\s*[:.\-–]\s*|\s+)/i],
  ['pic', /^pic\s*[:.\-–]\s*/i],
  ['phone', /^(?:telp|telepon|telephone|phone|hp|no\.?\s*hp)\s*[.:\-–]*\s*/i],
  ['email', /^(?:e[ -]?mail)\s*[.:\-–]*\s*/i],
  ['businessUnit', /^unit\s+bisnis\b\s*[:.\-–]*\s*/i],
  ['branch', /^(?:cabang|cab\.)\s*[:.\-–]*\s+/i],
  ['department', /^(?:departemen|department|dept\.)\s*[:.\-–]*\s+/i],
  ['city', /^kota\s*[:\-–]\s*/i],
  ['district', /^kabupaten\s*[:\-–]\s*/i],
  ['province', /^provinsi\s*[:\-–]\s*/i],
  ['postalCode', /^kode\s+pos\s*[:\-–]\s*/i],
  ['country', /^(?:negara|country)\s*[:\-–]\s*/i],
  ['building', /^(?:gedung|building)\s*[:\-–]\s*/i],
];
const email = /[\w.+-]+@[\w.-]+\.[a-z]{2,}/i;
const epoch = '1970-01-01T00:00:00.000Z';

function blockFields(lines: string[]) {
  const fields: Address['fields'] = {};
  const embeddedFields: AddressField[] = [];
  const address: string[] = [];
  let first = true;
  const add = (key: AddressField, value: string) => {
    fields[key] = fields[key] ? fields[key] + '\n' + value : value;
  };
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) {
      if (address.length) address.push(raw);
      continue;
    }
    const label = labelledFields.find(([, pattern]) => pattern.test(line));
    if (label) {
      const [key, pattern] = label;
      const value = ['branch', 'department', 'businessUnit'].includes(key) ? line : line.replace(pattern, '');
      if (value) add(key, value);
      else address.push(raw);
      continue;
    }
    if (email.test(line) && email.exec(line)?.[0] === line) { add('email', line); continue; }
    if (/^\+?\d[\d ().-]{6,}\d$/.test(line) && !first) { add('phone', line); continue; }
    if (first) {
      add('companyName', line);
      const branch = /\s+((?:cabang\b|cab\.?\s)\s*.+)$/i.exec(line)?.[1];
      if (branch && !fields.branch) { fields.branch = branch; embeddedFields.push('branch'); }
      first = false;
    } else {
      address.push(raw);
    }
  }
  while (address.length && !address.at(-1)?.trim()) address.pop();
  if (address.length) fields.address = address.join('\n');
  const inferred: [AddressField, RegExp][] = [
    ['building', /\b(?:Gedung|Lantai)\s+[^,\n]+/iu],
    ['city', /\bKota\.?\s+([\p{L} ]+)(?=\s*[,\n\d]|$)/iu],
    ['district', /\bKab(?:upaten)?\.?\s+([\p{L} ]+)(?=\s*[,\n\d]|$)/iu],
    ['province', /\b(?:Jawa (?:Barat|Timur|Tengah)|DKI Jakarta|Banten|DI Yogyakarta|Daerah Istimewa Yogyakarta)\b/iu],
    ['postalCode', /(?:^|[^\d./-])(\d{5})(?=\s*[,\n]|\s*$)/u],
  ];
  for (const [key, pattern] of inferred) {
    const match = pattern.exec(fields.address ?? '');
    if (match && !fields[key]) { fields[key] = (match[1] ?? match[0]).trim(); embeddedFields.push(key); }
  }
  if (fields.attention && !fields.pic && /^(?:ibu|bapak|mr\.?|mrs\.?)\s/i.test(fields.attention)) {
    fields.pic = fields.attention;
    embeddedFields.push('pic');
  }
  return { fields, embeddedFields };
}

function addUnique(records: Map<string, Address>, address: Address) {
  const key = addressKey(address);
  const existing = records.get(key);
  if (!existing) { records.set(key, address); return true; }
  for (const role of address.roles) if (!existing.roles.includes(role)) existing.roles.push(role);
  for (const source of address.sources) {
    const sameRaw = existing.sources.find((item) => item.file === source.file && item.sheet === source.sheet && item.raw === source.raw && source.cells);
    if (sameRaw) sameRaw.cells += ', ' + source.cells;
    else existing.sources.push(source);
  }
  if (address.verification === 'review') existing.verification = 'review';
  return false;
}

const headerAliases: Record<string, AddressField> = {
  company: 'companyName', 'nama perusahaan': 'companyName', perusahaan: 'companyName',
  nama: 'companyName', alamat: 'address', cabang: 'branch', 'unit bisnis': 'businessUnit',
  departemen: 'department', 'kode pos': 'postalCode', telp: 'phone', telepon: 'phone',
  kota: 'city', provinsi: 'province', up: 'attention', kategori: 'category',
};
const columns = new Map<string, AddressField>(ADDRESS_FIELDS.map((key) => [normalize(key), key]));
for (const [label, field] of Object.entries(headerAliases)) columns.set(label, field);

export function parseWorkbook(bytes: ArrayBuffer | Uint8Array, file: string): AddressFile {
  const workbook = XLSX.read(bytes, { type: 'array', raw: true });
  const records = new Map<string, Address>();
  const report: NonNullable<AddressFile['report']> = { found: 0, processed: 0, duplicates: 0, review: [] };
  const add = (address: Address) => {
    report.processed++;
    if (!addUnique(records, address)) report.duplicates++;
  };
  for (const sheet of workbook.SheetNames) {
    const worksheet = workbook.Sheets[sheet];
    const cells = Object.entries(worksheet).filter(([key, cell]) => !key.startsWith('!') && String(cell.v ?? '').trim());
    const tracks = new Map<number, { row: number; ref: string; text: string }[]>();
    for (const [key, cell] of cells) {
      const { c, r } = XLSX.utils.decode_cell(key);
      const merge = (worksheet['!merges'] ?? []).find((range) => range.s.c === c && range.s.r === r);
      const end = merge ? XLSX.utils.encode_cell(merge.e) : key;
      if (!tracks.has(c)) tracks.set(c, []);
      tracks.get(c)!.push({ row: r, ref: end === key ? key : key + ':' + end, text: String(cell.w ?? cell.v) });
    }
    const hasMarkers = [...tracks.values()].some((track) => track.some(({ text }) => text.split(/\r?\n/).some((line) => marker.test(line))));
    if (!hasMarkers) {
      const rows = XLSX.utils.sheet_to_json<unknown[]>(worksheet, { header: 1, raw: false, blankrows: true });
      const header = rows.findIndex((row) => row.some((cell) => columns.get(normalize(String(cell))) === 'companyName')
        && row.some((cell) => columns.get(normalize(String(cell))) === 'address'));
      if (header >= 0) {
        rows.slice(header + 1).forEach((row, index) => {
          if (!row.some((value) => String(value ?? '').trim())) return;
          report.found++;
          const rowNumber = index + header + 2 + XLSX.utils.decode_range(worksheet['!ref'] ?? 'A1').s.r;
          const source = { file, sheet, cells: String(rowNumber), raw: JSON.stringify(row) };
          const fields: Address['fields'] = {};
          const roles: Role[] = [];
          let favorite = false;
          let verification: Address['verification'] = 'unverified';
          rows[header].forEach((heading, column) => {
            const label = normalize(String(heading));
            const field = columns.get(label);
            const value = String(row[column] ?? '');
            if (field && value.trim()) fields[field] = value;
            if (label === 'roles') {
              if (/\bsender\b/i.test(value)) roles.push('sender');
              if (/\brecipient\b/i.test(value)) roles.push('recipient');
            }
            if (label === 'favorite') favorite = /^(true|1|yes)$/i.test(value);
            if (label === 'verification' && ['verified', 'review'].includes(value)) verification = value as Address['verification'];
          });
          if (!fields.companyName) { report.review.push({ reason: 'missing-company', source }); return; }
          if (!fields.address) { verification = 'review'; report.review.push({ reason: 'missing-address', source }); }
          add({ id: `excel:${sheet}:${rowNumber}`, fields, roles: roles.length ? roles : ['recipient'], favorite, verification, sources: [source], createdAt: epoch, updatedAt: epoch });
        });
        continue;
      }
    }
    for (const [column, track] of tracks) {
      track.sort((a, b) => a.row - b.row);
      const lines: { row: number; ref: string; text: string }[] = [];
      for (const cell of track) {
        cell.text.split(/\r\n|\n|\r/).forEach((text, index) => lines.push({ ...cell, ref: index ? cell.ref + '#' + (index + 1) : cell.ref, text }));
      }
      let role: Role | undefined;
      let block: typeof lines = [];
      let content: string[] = [];
      const finish = () => {
        if (!block.length) return;
        const source: Source = {
          file, sheet, cells: [block[0].ref + (block.length > 1 ? '–' + block.at(-1)!.ref : ''),
            ...new Set(block.map((entry) => entry.ref.split('#')[0]).filter((ref) => ref.includes(':'))),
          ].join(' · '),
          raw: block.map((entry, index) => {
            const gap = index ? Math.max(0, entry.row - block[index - 1].row - 1) : 0;
            return '\n'.repeat(gap) + entry.text;
          }).join('\n'),
        };
        if (!role) report.review.push({ reason: 'unmarked-content', source });
        else {
          const { fields, embeddedFields } = blockFields(content);
          if (!fields.companyName) report.review.push({ reason: 'missing-company', source });
          else {
            const missing = !fields.address || /^(?:jl\.?|jalan|alamat)\s/i.test(fields.companyName);
            if (missing) report.review.push({ reason: fields.address ? 'ambiguous-company' : 'missing-address', source });
            add({ id: `excel:${sheet}:${column}:${source.cells}`, fields, embeddedFields, roles: [role], sources: [source], favorite: false, verification: missing ? 'review' : 'unverified', createdAt: epoch, updatedAt: epoch });
          }
        }
        block = [];
        content = [];
      };
      for (const line of lines) {
        const match = marker.exec(line.text);
        if (match) {
          finish();
          report.found++;
          role = /^dari$/i.test(match[1]) ? 'sender' : 'recipient';
          block.push(line);
          if (line.text.slice(match[0].length).trim()) content.push(line.text.slice(match[0].length));
        } else {
          const previous = block.at(-1);
          if (previous && line.row > previous.row + 1) content.push('');
          block.push(line);
          content.push(line.text);
        }
      }
      finish();
    }
  }
  return { version: 1, addresses: [...records.values()], report };
}
