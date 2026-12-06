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
  await page.getByPlaceholder('Mau ngapain? Cari alat di sini...').fill('Kompres PDF');
  await page.getByRole('button').filter({ hasText: 'Kompres PDF' }).first().click();
  await page.getByText(/Langkah: pilih PDF, tentukan kualitas/i).waitFor({ state: 'visible' });
  await page.getByRole('button', { name: 'Coba dengan contoh' }).click();
  await page.getByRole('button', { name: 'Mulai Kompresi PDF' }).click();
  await page.getByRole('heading', { name: 'Kompresi PDF Selesai' }).waitFor({ state: 'visible', timeout: 30000 });
  const exampleDownloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Unduh Dokumen PDF' }).click();
  const exampleDownload = await exampleDownloadPromise;
  const exampleBytes = await readFile(await exampleDownload.path());
  const exampleOutput = await PDFDocument.load(exampleBytes);
  assert.equal(exampleOutput.getPageCount(), 1);
  assert.ok(exampleOutput.getPage(0).getSize().width > 0);
  assert.ok(exampleBytes.byteLength > 0);
  await page.getByRole('button', { name: 'Mulai Baru' }).click();
  await page.getByRole('button', { name: 'Switch to English' }).click();
  await page.getByText(/Steps: choose a PDF, select quality/i).waitFor({ state: 'visible' });
  await page.getByRole('button', { name: 'Try an example' }).waitFor({ state: 'visible' });
  await page.getByRole('button', { name: 'Ganti ke Bahasa Indonesia' }).click();
  const fixture = { name: 'scan.pdf', mimeType: 'application/pdf', buffer: await readFile('test-fixtures/scan.pdf') };

  for (let run = 0; run < 2; run += 1) {
    if (run > 0) {
      await page.getByRole('button', { name: 'Mulai Baru' }).click();
      await page.setViewportSize({ width: 360, height: 800 });
      await page.getByRole('button', { name: /aktifkan mode gelap|enable dark mode/i }).click();
    }
    await page.locator('input[type="file"]').first().setInputFiles(fixture);
    await page.getByRole('button', { name: 'Mulai Kompresi PDF' }).click();
    await page.getByRole('heading', { name: 'Kompresi PDF Selesai' }).waitFor({ state: 'visible', timeout: 30000 });
    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Unduh Dokumen PDF' }).click();
    const download = await downloadPromise;
    const outputBytes = await readFile(await download.path());
    assert.ok(outputBytes.byteLength > 0);
    const output = await PDFDocument.load(outputBytes);
    assert.equal(output.getPageCount(), 1);
    assert.deepEqual(output.getPage(0).getSize(), { width: 612, height: 792 });
  }

  assert.deepEqual(pageErrors, [], `page errors: ${pageErrors.join('; ')}`);
  console.log('PDF compression smoke passed twice; output PDFs reopened with the expected page count and page dimensions.');
} finally {
  await browser.close();
}
