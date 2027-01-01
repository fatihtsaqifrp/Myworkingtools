import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import { Document, Packer, Paragraph } from 'docx';
import JSZip from 'jszip';
import * as XLSX from 'xlsx';

const workbook = XLSX.utils.book_new();
const worksheet = XLSX.utils.aoa_to_sheet([
  ['Rekap Billing'],
  ['Debitur', 'Nomor Invoice', 'Total Invoice', 'Tanggal Invoice', 'Nama Klinik', 'BULAN LAYANAN', 'TAHUN PELAYANAN'],
  ['PT Contoh Satu', 'INV/2026/01', 420000, null, 'Klinik QA', 'Desember', 2026],
  ['PT Contoh Dua', 'INV/2026/02', 95000.5, new Date('2026-12-16T00:00:00Z'), 'Klinik QA'],
  ['PT Tanpa Nominal', 'INV/2026/03'],
  ['PT Ganda', 'INV/2026/04', 500],
  ['PT Ganda Lagi', 'INV/2026/04', 500],
]);
worksheet.C3 = { t: 'n', v: 420000, f: '210000*2' };
XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet([['Petunjuk']]), 'Info');
XLSX.utils.book_append_sheet(workbook, worksheet, 'Penagihan');
const original = XLSX.write(workbook, { bookType: 'xlsx', type: 'buffer' });

const chromiumPath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH;
const browser = await chromium.launch({ headless: true, ...(chromiumPath ? { executablePath: chromiumPath } : {}) });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.addInitScript(() => localStorage.setItem('fwt-language', 'id'));
  await page.goto(process.env.SMOKE_URL ?? 'http://127.0.0.1:5173/');
  await page.locator('input[type="search"]').first().fill('Smart Mailing');
  await page.getByRole('button').filter({ hasText: 'Smart Mailing' }).first().click();
  await page.getByRole('button', { name: 'Billing & tanda terima', exact: true }).click();

  const upload = page.getByLabel('Kertas kerja Excel (.xlsx)');
  const date = page.getByLabel(/Tanggal untuk baris/);
  const invoice = page.getByLabel('Invoice untuk pratinjau');
  const file = (name, buffer) => ({ name, buffer, mimeType: 'application/octet-stream' });
  const preview = async () => {
    await page.getByRole('button', { name: 'Buat pratinjau', exact: true }).click();
    const heading = page.getByRole('heading', { name: 'Pratinjau dokumen' });
    const issue = page.locator('.smail').getByRole('alert');
    await heading.or(issue).waitFor();
    if (await issue.isVisible()) assert.fail(await issue.innerText());
    await page.locator('section.billing-document').first().waitFor();
  };
  const archive = async (name) => {
    const download = page.waitForEvent('download');
    await page.getByRole('button', { name, exact: true }).click();
    return JSZip.loadAsync(await readFile(await (await download).path()));
  };
  const wordZip = async (zip, path) => JSZip.loadAsync(await zip.file(path).async('uint8array'));
  const assertMarks = async (word, count) => {
    const xml = await word.file('word/document.xml').async('string');
    assert.equal((xml.match(/<wp:inline/g) ?? []).length, count);
    if (count) {
      const rels = await word.file('word/_rels/document.xml.rels').async('string');
      const embeds = [...xml.matchAll(/r:embed="([^"]+)"/g)];
      assert.equal(embeds.length, count);
      for (const [, id] of embeds) {
        const name = id.slice('rIdBilling'.length);
        assert.ok(rels.includes(id));
        assert.ok(word.file(`word/media/billing-${name}.png`));
      }
    }
    return xml;
  };

  assert.match(await date.inputValue(), /^\d{4}-\d{2}-\d{2}$/);
  await upload.setInputFiles(file('billing.xlsx', original));
  await invoice.locator('option').nth(1).waitFor({ state: 'attached' });
  assert.equal(await invoice.locator('option').count(), 2);
  await page.getByText('5, 6, 7', { exact: false }).waitFor();
  await date.fill('2027-01-05');
  await preview();
  const single = await archive('Unduh ZIP invoice ini');
  const signedLater = await wordZip(single, '001_INV-2026-01/kwitansi.docx');
  const receipt = await assertMarks(signedLater, 0);
  assert.match(receipt, /PT Contoh Satu/);
  assert.match(receipt, /Desember 2026/);
  assert.match(receipt, /5 Januari 2027/);
  assert.match(receipt, /Rp 420\.000/);

  const markedImage = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 120;
    canvas.height = 60;
    const ctx = canvas.getContext('2d');
    ctx.strokeStyle = 'navy';
    ctx.lineWidth = 4;
    ctx.strokeRect(5, 5, 110, 50);
    return canvas.toDataURL('image/png').split(',')[1];
  });
  const image = Buffer.from(markedImage, 'base64');
  await page.getByLabel('Stempel (PNG/JPG)').setInputFiles(file('stamp.png', image));
  await page.getByText('stamp.png', { exact: true }).waitFor();
  await page.getByLabel('Tanda tangan (PNG/JPG)').setInputFiles(file('signature.png', image));
  await page.getByText('signature.png', { exact: true }).waitFor();
  const batch = await archive('Unduh ZIP semua (2)');
  assert.equal(Object.keys(batch.files).filter((name) => name.endsWith('.docx')).length, 4);
  for (const path of Object.keys(batch.files).filter((name) => name.endsWith('.docx'))) {
    const text = await assertMarks(await wordZip(batch, path), 2);
    if (path.startsWith('002')) {
      assert.match(text, /16 Desember 2026/);
      assert.match(text, /Rp 95\.000,50/);
    }
  }
  const sheetBytes = await batch.file('kertas-kerja-bertanggal.xlsx').async('uint8array');
  const dated = XLSX.read(sheetBytes, { cellDates: true });
  assert.deepEqual(dated.SheetNames, ['Info', 'Penagihan']);
  assert.equal(dated.Sheets.Penagihan.C3.f, '210000*2');
  assert.equal(dated.Sheets.Penagihan.D3.v.toISOString().slice(0, 10), '2027-01-05');
  assert.equal(dated.Sheets.Penagihan.D4.v.toISOString().slice(0, 10), '2026-12-16');
  assert.equal(dated.Sheets.Penagihan.D6, undefined);
  const originalZip = await JSZip.loadAsync(original);
  const datedZip = await JSZip.loadAsync(sheetBytes);
  assert.equal(await datedZip.file('xl/worksheets/sheet1.xml').async('string'), await originalZip.file('xl/worksheets/sheet1.xml').async('string'));

  await page.getByText('Opsional: atur penerbit dan template Word', { exact: true }).click();
  const templateInput = page.getByLabel('Template Kwitansi (.docx)', { exact: true });
  const template = async (paragraphs) => Packer.toBuffer(new Document({
    sections: [{ children: paragraphs.map((text) => new Paragraph(text)) }],
  }));
  await templateInput.setInputFiles(file('statis.docx', await template(['Contoh statis'])));
  await page.getByRole('button', { name: 'Buat pratinjau', exact: true }).click();
  await page.getByRole('alert').filter({ hasText: 'Lengkapi tag template Word' }).waitFor();
  await templateInput.setInputFiles(file('custom.docx', await template([
    'Layout QA {Debitur}', '{NomorInvoice}', '{Jumlah}', '{Tanggal}', '{@Bubuhan}',
  ])));
  await page.setViewportSize({ width: 390, height: 800 });
  await preview();
  const custom = await archive('Unduh ZIP invoice ini');
  assert.match(await assertMarks(await wordZip(custom, '001_INV-2026-01/kwitansi.docx'), 2), /Layout QA/);
  assert.deepEqual(errors, []);
  console.log('Billing smoke passed for date fill, preserved workbook, both templates, marks and batch ZIP.');
} finally {
  await browser.close();
}
