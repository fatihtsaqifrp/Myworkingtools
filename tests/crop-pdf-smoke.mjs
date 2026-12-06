import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright';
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
  await page.getByPlaceholder('Mau ngapain? Cari alat di sini...').fill('Potong PDF');
  await page.getByRole('button').filter({ hasText: 'Potong PDF' }).first().click();
  await page.getByText(/Langkah: pilih PDF, atur margin sambil melihat pratinjau/i).waitFor({ state: 'visible' });
  await page.getByRole('button', { name: 'Coba dengan contoh' }).click();
  await page.getByLabel('Crop margin Atas').waitFor({ state: 'visible', timeout: 30000 });
  await page.getByRole('button', { name: 'Potong PDF dan unduh' }).click();
  await page.getByRole('heading', { name: 'Crop PDF selesai' }).waitFor({ state: 'visible', timeout: 30000 });
  const exampleDownloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Unduh Dokumen PDF' }).click();
  const exampleDownload = await exampleDownloadPromise;
  const exampleOutput = await PDFDocument.load(await readFile(await exampleDownload.path()));
  assert.equal(exampleOutput.getPageCount(), 1);
  assert.ok(exampleOutput.getPage(0).getCropBox().height < exampleOutput.getPage(0).getMediaBox().height);
  await page.getByRole('button', { name: 'Mulai Baru' }).click();
  await page.getByRole('button', { name: 'Switch to English' }).click();
  await page.getByText(/Steps: choose a PDF, adjust the margins/i).waitFor({ state: 'visible' });
  await page.getByRole('button', { name: 'Try an example' }).waitFor({ state: 'visible' });
  await page.getByRole('button', { name: 'Ganti ke Bahasa Indonesia' }).click();
  const fixture = { name: 'many-pages.pdf', mimeType: 'application/pdf', buffer: await readFile('test-fixtures/many-pages.pdf') };

  for (let run = 0; run < 2; run += 1) {
    if (run > 0) {
      await page.getByRole('button', { name: 'Mulai Baru' }).click();
      await page.setViewportSize({ width: 360, height: 800 });
      await page.getByRole('button', { name: /aktifkan mode gelap|enable dark mode/i }).click();
    }
    await page.locator('input[type="file"]').first().setInputFiles(fixture);
    await page.getByLabel('Crop margin Atas').waitFor({ state: 'visible' });
    await page.getByLabel('Crop margin Atas').evaluate((input) => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, '10');
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new Event('change', { bubbles: true }));
    });
    await page.getByText('10%', { exact: true }).waitFor({ state: 'visible' });
    await page.getByRole('button', { name: 'Potong PDF dan unduh' }).click();
    await page.getByRole('heading', { name: 'Crop PDF selesai' }).waitFor({ state: 'visible', timeout: 30000 });
    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Unduh Dokumen PDF' }).click();
    const download = await downloadPromise;
    const output = await PDFDocument.load(await readFile(await download.path()));
    assert.equal(output.getPageCount(), 25);
    assert.ok(output.getPage(0).getCropBox().height < output.getPage(0).getMediaBox().height, 'crop box is smaller than the original page');
  }

  assert.deepEqual(pageErrors, [], `page errors: ${pageErrors.join('; ')}`);
  console.log('Crop PDF smoke passed twice; output PDFs reopened with all pages and a smaller crop box.');
} finally {
  await browser.close();
}
