import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import XLSX from 'xlsx';

const book = XLSX.utils.book_new();
XLSX.utils.book_append_sheet(
  book,
  XLSX.utils.aoa_to_sheet([
    ['tanggal_pelayanan', 'jenis_tindakan', 'no_rekam_medis', 'diagnosis'],
    ['2026-05-01', 'Medik', '000001', 'Alpha'],
    [],
    ['2026-05-02', 'Medik', '000002', 'Beta'],
  ]),
  'RS_UKP',
);
const browser = await chromium.launch();
try {
  const p = await browser.newPage({ permissions: ['clipboard-read', 'clipboard-write'] });
  p.setDefaultTimeout(12000);
  p.on('pageerror', (e) => console.error(e.message));
  const calls = [];
  p.on('request', (req) => {
    if (/\/api\/(ilogbook|ai)\/|iLogbook-Laptop.zip/.test(req.url())) calls.push(req.url());
  });
  const click = (name) => p.getByText(name, { exact: true }).first().click();
  await p.goto(process.env.BASE_URL || 'http://localhost:17845');
  await click('Kesehatan');
  await click('iLogbook · Catatan & Isian');
  await p.locator('#ilog-note').waitFor();
  await p
    .locator('main input[type=file]')
    .last()
    .setInputFiles({
      name: 'dummy.xlsx',
      mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      buffer: XLSX.write(book, { bookType: 'xlsx', type: 'buffer' }),
    });
  await click('Buka panel isian');
  await p.getByLabel('Salin no_rekam_medis').click();
  assert.equal(await p.evaluate(() => navigator.clipboard.readText()), '000001');
  await p.getByLabel('Baris berikutnya').click();
  await p.getByText('000002', { exact: true }).waitFor();
  assert.equal(await p.getByLabel('Baris Excel').locator('option:checked').innerText(), 'Baris 4');
  assert.equal(
    await p.getByRole('link', { name: 'Buka iLogbook resmi' }).getAttribute('href'),
    'https://internsip-logbook.kemkes.go.id/peserta/',
  );
  if (await p.getByText('Panel melayang', { exact: true }).count()) {
    await click('Panel melayang');
    await p.getByText('Kembalikan panel ke tab ini').waitFor({ timeout: 4000 });
    await p.waitForFunction(() => window.documentPictureInPicture.window?.document.body.textContent.includes('000002'));
    await click('Kembalikan panel ke tab ini');
    await p.getByText('000002', { exact: true }).waitFor();
    console.log('Floating panel OK');
  }
  await p.setViewportSize({ width: 375, height: 812 });
  await p.getByLabel('Baris sebelumnya').click();
  await p.getByText('000001', { exact: true }).waitFor();
  assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await p.getByRole('navigation', { name: 'Alur iLogbook' }).getByText('Catatan').click();
  await p
    .locator('#ilog-note')
    .fill(
      '| tanggal_pelayanan | jenis_tindakan | no_rekam_medis | diagnosis |\n| --- | --- | --- | --- |\n| 2026-05-03 | Medik | 000003 | Gamma |',
    );
  await click('Isi dari tabel');
  await click('Tambahkan draf ke Excel');
  await click('Buka panel isian');
  await p.getByLabel('Baris Excel').selectOption({ label: 'Baris 5' });
  await p.getByText('000003', { exact: true }).waitFor();
  const dragged = await p.getByText('000003', { exact: true }).evaluate((el) => {
    const dataTransfer = new DataTransfer();
    el.dispatchEvent(new DragEvent('dragstart', { dataTransfer, bubbles: true }));
    return dataTransfer.getData('text/plain');
  });
  assert.equal(dragged, '000003');
  assert.equal(await p.getByText(/Node.js|Mulai.command|iLogbook Laptop/).count(), 0);
  assert.deepEqual(calls, []);
  console.log('Browser entry, clipboard, sparse rows, mobile width and local data checks passed');
} finally {
  await browser.close();
}
