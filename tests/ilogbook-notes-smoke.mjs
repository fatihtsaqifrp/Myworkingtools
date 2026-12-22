import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import XLSX from 'xlsx';
const browser = await chromium.launch();
try {
  const p = await browser.newPage({ serviceWorkers: 'block' });
  p.setDefaultTimeout(13000);
  const calls = [];
  let failed = false;
  const data = (n) => ({
    tanggal_pelayanan: '2026-01-01',
    jenis_tindakan: 'Medik',
    no_rekam_medis: '0000' + n,
    diagnosis: 'Dyspepsia',
    diagnosis_banding: n === 1 ? 'Acute gastritis ; Typhoid fever' : '',
  });
  await p.route('**/api/ai/**', async (r) => {
    const { context } = r.request().postDataJSON();
    const source = JSON.parse(context).catatan;
    calls.push(source);
    if (source.includes('SECOND') && !failed) {
      failed = true;
      return r.fulfill({ status: 429, json: { error: 'Kuota simulasi' } });
    }
    return r.fulfill({ json: { text: JSON.stringify(data(source.includes('FIRST') ? 1 : 2)) } });
  });
  const click = (t) => p.getByText(t, { exact: true }).first().click();
  await p.goto(process.env.BASE_URL || 'http://localhost:17845');
  await click('Kesehatan');
  await click('iLogbook · Catatan & Isian');
  const note = p.locator('#ilog-note');
  await note.fill('Pasien 1\nFIRST\n---\nPasien 2\n' + 'x'.repeat(12001));
  await p.getByText(/Catatan 2 melebihi/).waitFor();
  await note.fill('Pasien 1\nFIRST ' + 'a'.repeat(6500) + '\n---\nPasien 2\nSECOND ' + 'b'.repeat(6500));
  const start = p.getByRole('button', { name: 'Buat 2 draf dengan Gemini' });
  assert(await start.isDisabled());
  await p.getByRole('checkbox', { name: /Saya sudah memeriksa/ }).check();
  await start.click();
  await p.getByText(/Kuota simulasi/).waitFor();
  await start.click();
  await p.getByLabel('Pilih draf').waitFor();
  assert.equal(calls.length, 3);
  assert(calls[0].includes('FIRST') && !calls[0].includes('SECOND'));
  assert(calls[1].includes('SECOND') && !calls[1].includes('FIRST'));
  assert.equal(calls[1], calls[2]);
  await p.getByText('diagnosis_banding · Acute gastritis', { exact: true }).waitFor();
  assert.equal(await p.locator('label').filter({ hasText: /Diagnosis banding/ }).locator('textarea').inputValue(), 'Typhoid fever');
  await click('Tambahkan 2 draf ke Excel');
  await p.getByText(/Draf 1 · Tinjau/).waitFor();
  await click('Sudah saya tinjau, abaikan label yang ditolak');
  await click('Lihat catatan asli');
  await p.getByText(/FIRST/).first().waitFor();
  await click('Berikutnya');
  await p
    .getByText(/SECOND/)
    .first()
    .waitFor();
  const rm = p.getByLabel(/No rekam medis/);
  assert.equal(await rm.inputValue(), '00002');
  await rm.fill('');
  await click('Tambahkan 2 draf ke Excel');
  await p.getByText(/Draf 2 · Lengkapi/).waitFor();
  await rm.fill('00009');
  await click('Sebelumnya');
  assert.equal(await rm.inputValue(), '00001');
  await click('Tambahkan 2 draf ke Excel');
  await p.getByText('2 baris di Excel').waitFor();
  await p.getByRole('navigation', { name: 'Alur iLogbook' }).getByText('Catatan').click();
  await note.fill(
    '| tanggal_pelayanan | jenis_tindakan | no_rekam_medis | diagnosis |\n| --- | --- | --- | --- |\n| 2026-01-02 | Medik | 00003 | Dyspepsia |\n| 2026-01-02 | Medik | 00004 | Typhoid fever |',
  );
  await click('Isi dari tabel');
  const diagnosis = p.locator('label').filter({ hasText: /Diagnosis · wajib/ }).locator('textarea');
  await diagnosis.fill('Nonexistent label');
  await click('Tambahkan 2 draf ke Excel');
  await p.getByText(/Perbaiki label di luar MASTER_ICD10/).waitFor();
  await diagnosis.fill('dyspepsia');
  await click('Tambahkan 2 draf ke Excel');
  await p.getByText('4 baris di Excel').waitFor();
  assert.equal(calls.length, 3);
  const download = p.waitForEvent('download');
  await click('Unduh workbook hasil');
  const book = XLSX.read(await readFile(await (await download).path()), { type: 'buffer' });
  const rows = XLSX.utils.sheet_to_json(book.Sheets.RS_UKP).filter((row) => row.no_rekam_medis);
  assert.equal(rows[0].diagnosis_banding, 'Typhoid fever');
  assert.equal(rows[2].diagnosis, 'Dyspepsia');
  assert.deepEqual(
    rows.map((row) => row.no_rekam_medis),
    ['00001', '00009', '00003', '00004'],
  );
  console.log(
    'Multi-patient notes, consent, per-patient budget, resume, separate edits, atomic validation and local table export passed',
  );
} finally {
  await browser.close();
}
