import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import JSZip from 'jszip';
import { PDFDocument } from 'pdf-lib';

const browser = await chromium.launch({
  headless: true,
  ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH } : {}),
  args: ['--no-sandbox'],
});

try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const pageErrors = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));
  await page.goto(process.env.SMOKE_URL ?? 'http://127.0.0.1:5173/', { waitUntil: 'networkidle' });
  await page.getByPlaceholder('Mau ngapain? Cari alat di sini...').fill('Gambar ke PDF');
  await page.getByRole('button').filter({ hasText: 'Gambar ke PDF' }).first().click();
  await page.getByText('Pilih atau seret gambar ke sini').waitFor({ state: 'visible' });
  await page.getByText(/Pilih tab, gunakan contoh atau file sendiri/i).waitFor({ state: 'visible' });
  await page.getByRole('button', { name: 'Coba dengan contoh' }).first().click();
  await page.getByRole('button', { name: /Ubah 1 Gambar Menjadi 1 File PDF/ }).click();
  await page.getByRole('heading', { name: 'Konversi ke PDF Selesai' }).waitFor({ state: 'visible', timeout: 30000 });
  const imageExampleDownloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Unduh Dokumen PDF' }).click();
  const imageExampleDownload = await imageExampleDownloadPromise;
  assert.equal((await PDFDocument.load(await readFile(await imageExampleDownload.path()))).getPageCount(), 1);
  await page.locator('.tool-back').click();
  await page.locator('#directory-query').fill('PDF ke gambar');
  assert.equal(await page.locator('.tool-card').first().getAttribute('id'), 'open-pdf2img');
  await page.locator('#open-pdf2img').press('Enter');
  await page.getByText('Pilih file PDF untuk diekstrak gambarnya').waitFor();
  assert.equal(await page.getByRole('button', { name: 'PDF ke Gambar (ZIP)' }).getAttribute('aria-pressed'), 'true');
  await page.waitForFunction(() => document.activeElement === document.querySelector('.upload-zone button'));
  await page.getByRole('button', { name: 'Coba dengan contoh' }).click();
  await page.getByRole('button', { name: 'Ekstrak Seluruh Halaman ke File ZIP' }).click();
  await page.getByRole('heading', { name: 'Ekstraksi Gambar Selesai' }).waitFor({ state: 'visible', timeout: 30000 });
  const pdfExampleDownloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Unduh File ZIP' }).click();
  const pdfExampleDownload = await pdfExampleDownloadPromise;
  const pdfExampleZip = await JSZip.loadAsync(await readFile(await pdfExampleDownload.path()));
  assert.equal(Object.keys(pdfExampleZip.files).filter((name) => !pdfExampleZip.files[name].dir).length, 2);
  await page.getByRole('button', { name: 'Mulai Baru' }).click();
  await page.getByRole('button', { name: 'Gambar ke PDF', exact: true }).click();
  await page.getByRole('button', { name: 'Switch to English' }).click();
  await page.getByText(/Choose a tab, try an example or add your own file/i).waitFor({ state: 'visible' });
  await page.getByRole('button', { name: 'Try an example' }).first().waitFor({ state: 'visible' });
  await page.getByRole('button', { name: 'Ganti ke Bahasa Indonesia' }).click();

  for (let run = 0; run < 2; run += 1) {
    if (run > 0) {
      await page.getByRole('button', { name: 'Mulai Baru' }).click();
      await page.getByRole('button', { name: 'Gambar ke PDF', exact: true }).click();
      await page.setViewportSize({ width: 360, height: 800 });
      await page.getByRole('button', { name: /aktifkan mode gelap|enable dark mode/i }).click();
    }
    const imageNames = run === 0 ? ['sample.png', 'sample.jpg'] : ['sample.webp', 'sample.png'];
    const imageFiles = await Promise.all(imageNames.map(async (name) => ({
      name,
      mimeType: name.endsWith('.png') ? 'image/png' : name.endsWith('.jpg') ? 'image/jpeg' : 'image/webp',
      buffer: await readFile(`test-fixtures/${name}`),
    })));
    await page.locator('input[type="file"]').first().waitFor({ state: 'attached' });
    await page.locator('input[type="file"]').first().setInputFiles(imageFiles);
    await page.getByRole('button', { name: /Ubah 2 Gambar Menjadi 1 File PDF/ }).click();
    await page.getByRole('heading', { name: 'Konversi ke PDF Selesai' }).waitFor({ state: 'visible', timeout: 30000 });
    let downloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Unduh Dokumen PDF' }).click();
    let download = await downloadPromise;
    const pdf = await PDFDocument.load(await readFile(await download.path()));
    assert.equal(pdf.getPageCount(), 2);
    assert.ok(Math.abs(pdf.getPage(0).getWidth() - 595.28) < 1, 'output uses A4 page width');

    await page.getByRole('button', { name: 'Mulai Baru' }).click();
    await page.getByRole('button', { name: 'PDF ke Gambar (ZIP)' }).click();
    await page.locator('input[type="file"]').first().setInputFiles({ name: 'text.pdf', mimeType: 'application/pdf', buffer: await readFile('test-fixtures/text.pdf') });
    await page.getByRole('button', { name: 'Ekstrak Seluruh Halaman ke File ZIP' }).click();
    await page.getByRole('heading', { name: 'Ekstraksi Gambar Selesai' }).waitFor({ state: 'visible', timeout: 30000 });
    downloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Unduh File ZIP' }).click();
    download = await downloadPromise;
    const zip = await JSZip.loadAsync(await readFile(await download.path()));
    const entries = Object.keys(zip.files).filter((name) => !zip.files[name].dir);
    assert.equal(entries.length, 1);
    const image = Buffer.from(await zip.file(entries[0]).async('uint8array'));
    assert.deepEqual([...image.subarray(0, 3)], [255, 216, 255], 'extracted image is a valid JPEG');
  }

  assert.deepEqual(pageErrors, [], `page errors: ${pageErrors.join('; ')}`);
  console.log('Image ↔ PDF smoke passed twice; image PDF and extracted ZIP outputs reopened with valid contents.');
} finally {
  await browser.close();
}
