import * as XLSX from 'xlsx';
const workerScope = self as unknown as { postMessage(message: unknown, transfer?: Transferable[]): void };

type Row = Record<string, string>;
type RequestMessage = { id: number; type: 'load'; buffer: ArrayBuffer } | { id: number; type: 'append'; sheet: string; row: Row } | { id: number; type: 'export' };
let workbook: XLSX.WorkBook | null = null;

const REQUIRED: Record<string, string[]> = {
  RS_UKP: ['tanggal_pelayanan', 'jenis_tindakan', 'no_rekam_medis', 'diagnosis'],
  PKM_UKP: ['tanggal_pelayanan', 'jenis_tindakan', 'no_rekam_medis', 'diagnosis'],
  RS_TM: ['tanggal_pelayanan', 'no_rekam_medis', 'diagnosis', 'tindakan_medis'],
  PKM_TM: ['tanggal_pelayanan', 'no_rekam_medis', 'diagnosis', 'tindakan_medis'],
  PKM_UKM: ['kategori', 'tipe_kegiatan', 'tanggal_pelayanan', 'judul'],
};

function load(buffer: ArrayBuffer) {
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
  const diagnoses = workbook.Sheets.MASTER_ICD10
    ? XLSX.utils.sheet_to_json<unknown[]>(workbook.Sheets.MASTER_ICD10, { header: 1, defval: '' })
      .slice(1).map((row) => String(row[0] ?? '').trim()).filter(Boolean)
    : [];
  const sheets = Object.keys(REQUIRED).filter((name) => workbook?.Sheets[name]).map((name) => {
    const rows = XLSX.utils.sheet_to_json<unknown[]>(workbook!.Sheets[name], { header: 1, defval: '' });
    const headers = (rows[0] ?? []).map((header) => String(header ?? '').trim()).filter(Boolean);
    const entries = rows.slice(1).filter((row) => headers.some((_, index) => String(row[index] ?? '').trim())).length;
    return { name, headers, entries, required: REQUIRED[name] };
  });
  return { sheets, codebook, diagnoses };
}

self.onmessage = (event: MessageEvent<RequestMessage>) => {
  const { id } = event.data;
  try {
    if (event.data.type === 'load') {
      self.postMessage({ id, ok: true, result: load(event.data.buffer) });
      return;
    }
    if (!workbook) throw new Error('Muat workbook terlebih dahulu.');
    if (event.data.type === 'append') {
      const { sheet, row } = event.data;
      const ws = workbook.Sheets[sheet];
      if (!ws || !REQUIRED[sheet]) throw new Error('Sheet logbook tidak ditemukan.');
      const rows = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, defval: '' });
      const headers = (rows[0] ?? []).map((value) => String(value ?? '').trim());
      if (!headers.length) throw new Error('Header sheet kosong.');
      const missing = REQUIRED[sheet].filter((key) => !String(row[key] ?? '').trim());
      if (missing.length) throw new Error(`Field wajib belum terisi: ${missing.join(', ')}.`);
      const output = headers.map((header) => row[header] ?? '');
      let lastDataRow = 0;
      rows.slice(1).forEach((values, index) => {
        if (headers.some((header, column) => header && String(values[column] ?? '').trim())) lastDataRow = index + 1;
      });
      XLSX.utils.sheet_add_aoa(ws, [output], { origin: lastDataRow + 1 });
      self.postMessage({ id, ok: true, result: { message: 'Draft ditambahkan ke workbook.' } });
      return;
    }
    const written = XLSX.write(workbook, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer | Uint8Array;
    const data = written instanceof ArrayBuffer
      ? written
      : written.buffer.slice(written.byteOffset, written.byteOffset + written.byteLength) as ArrayBuffer;
    workerScope.postMessage({ id, ok: true, result: data }, [data]);
  } catch (error) {
    self.postMessage({ id, ok: false, error: error instanceof Error ? error.message : 'Pemrosesan workbook gagal.' });
  }
};
