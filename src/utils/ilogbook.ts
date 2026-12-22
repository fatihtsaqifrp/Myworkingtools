type Row = Record<string, string>;
type Options = Record<string, string[]>;

export function readTables(text: string): Row[] | null {
  const lines = text.replace(/[\u2060\u200b]/g, '').split(/\r?\n/);
  const start = lines.findIndex(line => /^\s*\|.*\btanggal_pelayanan\b/i.test(line));
  if (start < 0) return null;
  const split = (line: string) => line.trim().replace(/^\||\|$/g, '').split('|').map(value => value.trim());
  const keys = split(lines[start]).map(key => key.replace(/\*/g, '').toLowerCase());
  const divider = split(lines[start + 1] ?? '');
  if (divider.length !== keys.length || !divider.every(value => /^:?-{3,}:?$/.test(value)) ||
    keys.some(key => !key) || new Set(keys).size !== keys.length)
    throw new Error('Periksa header dan pemisah tabel.');
  const body = lines.slice(start + 2).join('\n').trim();
  if (!body.startsWith('|') || !body.endsWith('|')) throw new Error('Tabel kosong atau tidak lengkap.');
  return body.split(/\n(?=[ \t]*\|)/).map((line, index) => {
    const values = split(line);
    if (!line.trim().endsWith('|') || values.length !== keys.length || values.every(v=>!v) ||
      values.some(v => v.toLowerCase() === 'tanggal_pelayanan'))
      throw new Error('Periksa jumlah kolom pada baris data '+(index+1)+'. Gunakan satu header untuk seluruh tabel.');
    return Object.fromEntries(keys.map((key, i) => [key, values[i]
      .replace(/<br\s*\/?>/gi, '\n').replace(/\n{3,}/g, '\n\n').replace(/\*([^*\n]+)\*/g, '$1')]));
  });
}

export function readTable(text:string):Row|null {
  const rows=readTables(text);
  if(rows && rows.length!==1) throw new Error('Diperlukan satu baris.');
  return rows?.[0] ?? null;
}

export function splitNotes(text: string) {
  const normalized=text.replace(/\r\n?/g,'\n').trim();
  if (!normalized) return [];
  const header=/^(?:#{1,4}\s*)?(?:pasien|kegiatan|kasus)\s*(?:ke[- ]?)?#?\d+(?=\s*(?:$|[:.)\-]))/i;
  const blocks:string[]=[];
  for(const section of normalized.split(/^[ \t]*(?:-{3,}|={3,})[ \t]*$/m)){
    let current:string[]=[];
    const flush=()=>{
      const source=current.join('\n').trim();
      if(source) blocks.push(source);
      current=[];
    };
    for(const line of section.split('\n')){
      if(header.test(line.trim()) && current.length) flush();
      current.push(line.trimEnd());
    }
    flush();
  }
  return blocks;
}

// Local planning estimate only. Include instructions, schema and serialized context.
export const estimateTokens=(text:string)=>Math.ceil(new TextEncoder().encode(text).length/3);
export const inputBudget=6000;
export function parsePatientReply(text:string,headers:string[]) {
  const raw=text.trim().replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/,'');
  let value;
  try {value=JSON.parse(raw);}catch {throw new Error('Jawaban Gemini terpotong atau formatnya salah. Ringkas catatan ini lalu coba lagi.');}
  if(!value || Array.isArray(value) || typeof value!=='object' ||
     !headers.some(k=>typeof value[k]==='string' && value[k].trim()) ||
     Object.values(value).some(v=>typeof v!=='string' && typeof v!=='number' && v!==null))
    throw new Error('Gemini belum menghasilkan satu draf yang valid. Periksa pemisah pasien.');
  return value as Record<string,unknown>;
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
