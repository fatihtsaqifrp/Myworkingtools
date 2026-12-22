type Row = Record<string, string>;
type Options = Record<string, string[]>;

export function readTable(text: string): Row | null {
  const lines = text.replace(/[\u2060\u200b]/g, '').split(/\r?\n/);
  const start = lines.findIndex(line => /^\s*\|.*\btanggal_pelayanan\b/i.test(line));
  if (start < 0) return null;
  const split = (line: string) => line.trim().replace(/^\||\|$/g, '').split('|').map(value => value.trim());
  const keys = split(lines[start]).map(key => key.replace(/\*/g, '').toLowerCase());
  const values = split(lines.slice(start + 2).join('\n'));
  if (!/^\s*\|\s*:?-{3}/.test(lines[start + 1]) || values.length !== keys.length ||
      new Set(keys).size !== keys.length) {
    throw new Error('Tempel tabel dengan satu baris pasien dan jumlah kolom yang sesuai header.');
  }
  return Object.fromEntries(keys.map((key, i) => [key, values[i]
    .replace(/<br\s*\/?>/gi, '\n').replace(/\n{3,}/g, '\n\n').replace(/\*([^*\n]+)\*/g, '$1')]));
}

const normalize = (s: string) => s.toLowerCase().replace(/[\s/-]+/g, '');
export function mapDraft(source: Record<string, unknown>, headers: string[], options: Options) {
  const row: Row = {};
  const warnings: string[] = [];
  for (const key of headers) {
    const raw = source[key];
    const value = (Array.isArray(raw) ? raw.join(' ; ') : String(raw ?? '')).trim();
    row[key] = /^(-|—|n\/a)$/i.test(value) ? '' : value;
  }
  if (row.status_rujukan && /rawat inap|observasi|rawat jalan/i.test(row.status_rujukan)
      && 'status_perawatan' in row && !row.status_perawatan && !/rujuk/i.test(row.status_rujukan)) {
    row.status_perawatan = row.status_rujukan;
    row.status_rujukan = '';
    warnings.push('Keterangan perawatan dipindahkan ke status_perawatan. Periksa status rujukan.');
  }
  for (const key of headers) {
    if (!row[key] || !options[key]?.length) continue;
    const match = options[key].find(option => normalize(option) === normalize(row[key]));
    if (!match) warnings.push(`${key} “${row[key]}” tidak tersedia. Pilih nilai yang sesuai.`);
    row[key] = match ?? '';
  }
  return { row, warnings };
}

export function unknownLabels(row: Row, master: string[]) {
  if (!master.length) return [];
  const known = new Set(master.map(label => label.toLowerCase()));
  return [row.diagnosis, row.diagnosis_banding].filter(Boolean).join(';').split(';')
    .map(label => label.trim()).filter(label => label && !known.has(label.toLowerCase()));
}

// Reverse proxies may replace an upstream failure with a branded HTML page.
export async function readIlogbookResponse(response: Response) {
  const data = await response.json().catch(() => null);
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new Error(`Respons layanan iLogbook tidak valid (HTTP ${response.status}). Periksa koneksi atau coba lagi nanti. Workbook tetap tersedia di tab ini.`);
  }
  return data;
}
