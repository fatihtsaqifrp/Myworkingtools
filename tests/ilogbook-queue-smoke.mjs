import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import XLSX from 'xlsx';
const browser = await chromium.launch();
try {
  const web = await browser.newPage({ permissions: ['clipboard-read', 'clipboard-write'] });
  const file = XLSX.utils.book_new();
  const row = { tanggal_pelayanan: '2026-01-01', jenis_tindakan: 'Medik', no_rekam_medis: '000011', diagnosis: 'Alpha' };
  XLSX.utils.book_append_sheet(file, XLSX.utils.json_to_sheet([row, { ...row, no_rekam_medis: '000022' }, row]), 'RS_UKP');
  await web.goto(process.env.BASE_URL || 'http://localhost:17845');
  const click = (t) => web.getByText(t, { exact: true }).first().click();
  await click('Kesehatan');
  await click('iLogbook · Catatan & Isian');
  await web.locator('#ilog-note').waitFor();
  await web
    .locator('main input[type=file]')
    .last()
    .setInputFiles({
      name: 'queue.xlsx',
      mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      buffer: XLSX.write(file, { type: 'buffer', bookType: 'xlsx' }),
    });
  await click('Buka panel isian');
  const bookmark = await web.getByRole('link', { name: 'Isi iLogbook', exact: true }).getAttribute('href');
  await click('Salin antrean · 3 baris');
  await web.getByText(/Periksa duplikat/).waitFor();
  await web.getByLabel('Sampai baris').selectOption('3');
  await click('Salin antrean · 2 baris');
  await web.getByText(/2 baris disalin/).waitFor();
  const packet = await web.evaluate(() => navigator.clipboard.readText());
  assert.equal(JSON.parse(packet).items.length, 2);

  // Intercept all navigation before opening the mock official form, including popups.
  const fake = await browser.newContext({ serviceWorkers: 'block' });
  const saves = [];
  await fake.exposeFunction('record', (s) => saves.push(s));
  let scenario = 'success';
  await fake.route('**/*', (r) =>
    r.fulfill({
      contentType: 'text/html',
      body: `<!doctype html><html><body>
    <input type="date"><input placeholder="Rekam Medis">
    <select name="jenis_tindakan"><option value="">Pilih</option><option>Medik</option></select>
    ${scenario === 'missing' ? '' : '<textarea name="diagnosis"></textarea>'}
    <button type="button" onclick="record('FINAL')">Kirim Data</button>
    <button type="button" onclick="document.querySelector('dialog').showModal()">Simpan Sebagai Draf</button>
    <dialog role="dialog">Apakah Anda yakin menyimpan draf?
      <button type="button" onclick="record(document.querySelector('[placeholder]').value);this.parentNode.close();document.querySelector('output').textContent='${scenario === 'error' ? 'Gagal menyimpan' : 'Draf berhasil disimpan'}'">Ya</button>
    </dialog>
    <output role="status"></output>
    </body></html>`,
    }),
  );
  const page = await fake.newPage();
  page.setDefaultTimeout(14000);
  page.on('pageerror', (e) => console.error(e.message));
  const url = 'https://internsip-logbook.kemkes.go.id/peserta/ukpAdd?typeStase=RS';
  async function open() {
    await page.goto(url);
    page.once('dialog', (dialog) => dialog.accept(packet));
    await page.evaluate((href) => {
      location.href = href;
    }, bookmark);
    await page.getByText('Mulai simpan 2 draf').waitFor();
  }
  async function run(mode, expect) {
    scenario = mode;
    await open();
    const popup = page.waitForEvent('popup');
    await page.getByText('Mulai simpan 2 draf').click();
    const worker = await popup;
    try {
      await page.getByText(expect).waitFor();
    } catch (err) {
      console.error(await page.locator('dialog:visible').textContent());
      throw err;
    } finally {
      await worker.close();
    }
    await page.getByText('Tutup', { exact: true }).click();
  }
  await open();
  await page.getByText('Batal', { exact: true }).click();
  assert.deepEqual(saves, []);
  await run('success', /2 draf terkonfirmasi/);
  assert.deepEqual(saves, ['000011', '000022']);
  await run('missing', /Periksa kolom diagnosis/);
  assert.deepEqual(saves, ['000011', '000022']);
  await run('error', /Penyimpanan belum terkonfirmasi/);
  assert.deepEqual(saves, ['000011', '000022', '000011']);
  console.log('Queue, cancellation, exact draft confirmation, duplicate prevention and safe stops passed');
} finally {
  await browser.close();
}
