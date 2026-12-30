import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import { PDFDocument } from 'pdf-lib';

const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH });

try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, serviceWorkers: 'block' });
  const errors = [];
  const ocrRequests = [];
  const aiRequests = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/api/ocr', route => {
    ocrRequests.push(route.request());
    return route.fulfill({ json: { text: 'Synthetic OCR handoff fixture' } });
  });
  await page.route('**/api/ai/research', route => {
    aiRequests.push(route.request());
    return route.fulfill({ status: 503, json: { error: 'Mock only' } });
  });
  await page.goto(process.env.SMOKE_URL ?? 'http://127.0.0.1:10000/');
  const workspace = id => page.locator(`.tool-workspace[data-tool="${id}"]`);
  async function open(id, query) {
    await page.locator('#directory-query').fill(query);
    await page.locator(`#open-${id}`).click();
    await workspace(id).locator('.tool-content').waitFor();
  }
  async function merge(name, inputs) {
    await open('merge', 'Gabungkan PDF');
    if (inputs) await workspace('merge').locator('input[type="file"]').first().setInputFiles(inputs);
    else await page.getByRole('button', { name: 'Coba dengan contoh' }).click();
    await page.getByRole('button', { name: /Gabungkan \d+ File PDF/ }).click();
    await page.getByPlaceholder('hasil', { exact: true }).fill(name);
  }
  const back = () => page.locator('.tool-back').click();
  const more = page.getByText('Lanjutkan di alat lain', { exact: true });

  // Leaving while the destination is still loading clears the file before it can be consumed.
  let releaseLoad;
  const loadGate = new Promise(resolve => { releaseLoad = resolve; });
  await page.route('**/assets/CompressTool-*.js', async route => {
    await loadGate;
    await route.continue();
  }, { times: 1 });
  await merge('discarded');
  await more.click();
  await page.getByRole('button', { name: 'Kompres PDF', exact: true }).click();
  await workspace('compress').locator('.tool-loading').waitFor();
  await back();
  releaseLoad();
  await open('compress', 'Kompres PDF');
  await page.getByText('Pilih dokumen PDF yang ingin dikompres').waitFor();
  assert.equal(await page.getByText('discarded.pdf', { exact: true }).count(), 0);
  await back();

  await merge('hasil pilihan.pdf');
  await more.click();
  await page.getByRole('button', { name: 'Kompres PDF', exact: true }).click();
  await workspace('compress').getByText('hasil pilihan.pdf', { exact: true }).waitFor();
  await page.getByRole('button', { name: 'Mulai Kompresi PDF' }).click();
  await page.getByRole('heading', { name: 'Kompresi PDF Selesai' }).waitFor();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Unduh Dokumen PDF' }).click();
  assert.ok((await PDFDocument.load(await readFile(await (await download).path()))).getPageCount() >= 2);
  await more.click();
  await page.getByRole('button', { name: 'Tanda Tangan & Stempel', exact: true }).click();
  await workspace('sign').getByText(/Pratinjau Halaman 1 dari [2-9]/).waitFor();
  await page.getByRole('button', { name: 'Stempel', exact: true }).click();
  await page.getByRole('button', { name: /Bubuhkan ke Halaman 1/ }).click();
  await page.getByRole('heading', { name: 'Tanda Tangan Berhasil Disematkan' }).waitFor();
  await back();
  await open('sign', 'Tanda tangan PDF');
  await page.getByText('Pilih dokumen PDF untuk ditandatangani').waitFor();
  await back();

  await merge('untuk sensor');
  await more.click();
  await page.getByRole('button', { name: 'Sensor PDF', exact: true }).click();
  await workspace('protect').getByText('untuk sensor.pdf', { exact: true }).waitFor();
  await page.getByText(/Atur Kotak Sensor \(Halaman 1 dari [2-9]\)/).waitFor();
  await back();

  const pdf = await PDFDocument.create();
  for (let i = 0; i < 36; i += 1) pdf.addPage().drawText(`Halaman ${i + 1}`);
  await merge('uji-batal', [
    { name: 'batch.pdf', mimeType: 'application/pdf', buffer: Buffer.from(await pdf.save()) },
    { name: 'text.pdf', mimeType: 'application/pdf', buffer: await readFile('test-fixtures/text.pdf') },
  ]);
  await more.click();
  await page.getByRole('button', { name: 'Kompres PDF', exact: true }).click();
  await page.getByRole('button', { name: 'Mulai Kompresi PDF' }).click();
  await page.locator('.processing-progress').getByRole('button', { name: 'Batalkan', exact: true }).click();
  await page.getByRole('button', { name: 'Mulai Kompresi PDF' }).waitFor();
  assert.equal(await page.getByRole('heading', { name: 'Kompresi PDF Selesai' }).count(), 0);
  await back();

  // Use the scanner's existing OCR handoff and the OCR result as a local notebook source.
  await open('ai-research-studio', 'AI Research Studio');
  await page.locator('input[type="file"]').setInputFiles({ name: 'earlier.txt', mimeType: 'text/plain', buffer: Buffer.from('Existing local source') });
  await page.getByText('earlier.txt', { exact: true }).waitFor();
  await back();
  await open('document-scanner', 'Document Scanner');
  await workspace('document-scanner').locator('input[type="file"]').first().setInputFiles({
    name: 'sample.png', mimeType: 'image/png', buffer: await readFile('test-fixtures/sample.png'),
  });
  await page.getByRole('button', { name: 'Buka halaman di OCR' }).click();
  await workspace('ocr').getByText('sample-scan.jpg', { exact: true }).waitFor();
  assert.equal(ocrRequests.length, 0);
  await page.getByLabel('Mesin OCR').selectOption('space');
  const runOcr = page.getByRole('button', { name: 'Mulai OCR dengan OCR.space' });
  assert.equal(await runOcr.isDisabled(), true);
  await page.getByLabel(/Saya setuju mengirim file ini ke OCR.space/i).check();
  await runOcr.click();
  await page.getByRole('button', { name: 'Buka di Notebook Riset' }).click();
  await workspace('ai-research-studio').getByText('sample-scan_ocr.txt', { exact: true }).waitFor();
  await page.getByText('1 dipilih · 2 sumber').waitFor();
  await page.getByRole('tab', { name: 'Rangkuman' }).click();
  assert.equal(await page.getByRole('button', { name: 'Buat rangkuman' }).isDisabled(), true);
  assert.equal(ocrRequests.length, 1);
  assert.equal(aiRequests.length, 0);
  await back();
  await open('ai-research-studio', 'AI Research Studio');
  await page.getByText('2 dipilih · 2 sumber').waitFor();
  assert.equal(await page.getByText('sample-scan_ocr.txt', { exact: true }).count(), 1);
  await back();

  await open('document-scanner', 'Document Scanner');
  await workspace('document-scanner').locator('input[type="file"]').first().setInputFiles({
    name: 'sample.png', mimeType: 'image/png', buffer: await readFile('test-fixtures/sample.png'),
  });
  const scannerName = page.getByRole('textbox', { name: 'Nama file', exact: true });
  await scannerName.fill('hasil-scan-awal');
  await page.getByRole('button', { name: 'Unduh PDF', exact: true }).click();
  await page.getByRole('heading', { name: 'PDF scan selesai' }).waitFor();
  await scannerName.fill('nama-edit-setelah-scan');
  await page.getByRole('button', { name: 'Buka di Sensor PDF', exact: true }).click();
  await workspace('protect').getByText('hasil-scan-awal.pdf', { exact: true }).waitFor();
  assert.deepEqual(errors, []);
  console.log('PDF and OCR local handoffs passed, including lazy navigation cancellation, one-time input, explicit processing and cloud consent.');
} finally {
  await browser.close();
}
