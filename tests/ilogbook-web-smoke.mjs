import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import XLSX from 'xlsx';

const book = XLSX.utils.book_new();
XLSX.utils.book_append_sheet(
  book,
  XLSX.utils.aoa_to_sheet([
    ['tanggal_pelayanan', 'jenis_tindakan', 'no_rekam_medis', 'diagnosis'],
    ['2026-05-01', 'Medik', '000001', 'Dyspepsia'],
    [],
    ['2026-05-02', 'Medik', '000002', 'Acute appendicitis'],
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
  await p.getByRole('navigation', { name: 'Alur iLogbook' }).getByText('Otomasi').click();
  for (const code of ['RS_UKP', 'RS_TM', 'PKM_UKP', 'PKM_TM', 'PKM_UKM']) {
    await click(code);
    await p.getByText('Tambah catatan ' + code, { exact: true }).waitFor();
  }
  await click('Tambah catatan PKM_UKM');
  assert.equal(await p.getByLabel('Jenis logbook').inputValue(), 'PKM_UKM');
  await p.getByRole('navigation', { name: 'Alur iLogbook' }).getByText('Otomasi').click();
  await p
    .locator('main input[type=file]')
    .last()
    .setInputFiles({
      name: 'dummy.xlsx',
      mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      buffer: XLSX.write(book, { bookType: 'xlsx', type: 'buffer' }),
    });
  await p.getByText('Simpan draf · RS_UKP', { exact: true }).waitFor();
  await click('RS_TM');
  await p.getByText(/File ini tidak memuat sheet RS_TM/).waitFor();
  assert.equal(await p.getByText(/Simpan otomatis ·/).count(), 0);
  await click('RS_UKP');
  console.log('All five targets accessible with empty and partial workbooks');
  const guide = p
    .locator('section')
    .filter({ has: p.getByRole('heading', { name: 'Hubungkan dari Beranda iLogbook' }) })
    .last();
  await guide.scrollIntoViewIfNeeded();
  await p.getByRole('link', { name: 'Isi iLogbook', exact: true }).click();
  await p.getByText(/Klik dan tahan tombol/).waitFor();
  await p.waitForFunction(() => document.querySelector('.ilog-demo-0')?.getAnimations()[0]?.currentTime > 1250);
  await click('Jeda');
  if (process.env.GUIDE_IMAGE) await guide.screenshot({ path: '/tmp/ilogguide.png' });
  await click('Putar');
  await p.getByText('Ulangi', { exact: true }).waitFor({ timeout: 17000 });
  await click('Ulangi');
  await p.locator('.ilog-demo-0').waitFor();
  await click('2. Buka iLogbook');
  await p.locator('.ilog-demo-1').waitFor();
  await p.emulateMedia({ reducedMotion: 'reduce' });
  assert.equal(await p.locator('.ilog-demo-1').evaluate((el) => el.getAnimations().length), 0);
  await click('3. Kembali ke Tools');
  await p.locator('.ilog-demo-2').waitFor();
  console.log('Bookmark demo, replay, pause, manual steps and reduced motion passed');
  await click('Pratinjau dan salin per baris');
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
      '| tanggal_pelayanan | jenis_tindakan | no_rekam_medis | diagnosis |\n| --- | --- | --- | --- |\n| 2026-05-03 | Medik | 000003 | Typhoid fever |',
    );
  await click('Isi dari tabel');
  await click('Tambahkan draf ke Excel');
  await click('Lanjut ke otomasi');
  await click('Pratinjau dan salin per baris');
  await p.getByLabel('Baris Excel').selectOption({ label: 'Baris 5' });
  await p.getByText('000003', { exact: true }).waitFor();
  const dragged = await p.getByText('000003', { exact: true }).evaluate((el) => {
    const dataTransfer = new DataTransfer();
    el.dispatchEvent(new DragEvent('dragstart', { dataTransfer, bubbles: true }));
    return dataTransfer.getData('text/plain');
  });
  assert.equal(dragged, '000003');
  assert.equal(await p.getByText(/Node.js|Mulai.command|iLogbook Laptop/).count(), 0);
  p.once('dialog', dialog => dialog.accept());
  book.Sheets.RS_UKP.D2 = { t: 's', v: 'Outside master ; Dyspepsia' };
  XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet([['Diagnosis'], ['Outside master']]), 'MASTER_ICD10');
  await p.locator('main input[type=file]').last().setInputFiles({
    name: 'invalid.xlsx',
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    buffer: XLSX.write(book, { bookType: 'xlsx', type: 'buffer' }),
  });
  await p.getByText('Simpan draf · RS_UKP', { exact: true }).waitFor();
  await click('Alternatif · Salin antrean manual');
  await p.getByRole('button', { name: /Salin antrean ·/ }).click();
  await p.getByText(/2 baris disalin/).waitFor();
  await p.getByText(/Log Excel · 1 catatan/).click();
  await p.getByText(/Baris 2 · diagnosis · Outside master dilewati/).waitFor();
  const packet = JSON.parse(await p.evaluate(() => navigator.clipboard.readText()));
  assert.equal(packet.items[0].row.diagnosis, 'Dyspepsia');
  assert.equal(packet.items.length, 2);
  await click('Pratinjau dan salin per baris');
  await p.getByText('Dyspepsia', { exact: true }).waitFor();
  assert(await p.getByRole('button', { name: 'Salin untuk isi otomatis' }).isEnabled());
  await p.getByRole('navigation', { name: 'Alur iLogbook' }).getByText('Tinjau').click();
  const downloading = p.waitForEvent('download');
  await click('Unduh workbook hasil');
  const cleaned = XLSX.read(await (await import('node:fs/promises')).readFile(await (await downloading).path()), {type: 'buffer'});
  assert.equal(cleaned.Sheets.RS_UKP.D2.v, 'Dyspepsia');
  assert.equal(cleaned.Sheets.RS_UKP.D4.v, 'Acute appendicitis');
  assert.deepEqual(calls, []);
  console.log('Browser entry, clipboard, sparse rows, mobile width and local data checks passed');
} finally {
  await browser.close();
}
