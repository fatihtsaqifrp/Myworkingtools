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
  await page.getByPlaceholder('Mau ngapain? Cari alat di sini...').fill('Watermark PDF');
  await page.getByRole('button').filter({ hasText: 'Watermark PDF' }).first().click();
  await page.getByText(/Langkah: pilih PDF, atur teks\/posisi/i).waitFor({ state: 'visible' });
  await page.getByRole('button', { name: 'Coba dengan contoh' }).click();
  await page.getByPlaceholder('Contoh: RAHASIA / DRAFT / SALINAN').waitFor({ state: 'visible', timeout: 30000 });
  await page.getByRole('button', { name: 'Terapkan Watermark & Nomor Halaman' }).click();
  await page.getByRole('heading', { name: 'Watermark & Nomor Halaman Berhasil Diterapkan' }).waitFor({ state: 'visible', timeout: 30000 });
  const exampleDownloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Unduh Dokumen PDF' }).click();
  const exampleDownload = await exampleDownloadPromise;
  assert.equal((await PDFDocument.load(await readFile(await exampleDownload.path()))).getPageCount(), 2);
  await page.getByRole('button', { name: 'Mulai Baru' }).click();
  await page.getByRole('button', { name: 'Switch to English' }).click();
  await page.getByText(/Steps: choose a PDF, set the text\/position/i).waitFor({ state: 'visible' });
  await page.getByRole('button', { name: 'Try an example' }).waitFor({ state: 'visible' });
  await page.getByRole('button', { name: 'Ganti ke Bahasa Indonesia' }).click();
  const sourceBytes = await readFile('test-fixtures/many-pages.pdf');
  const fixture = { name: 'many-pages.pdf', mimeType: 'application/pdf', buffer: sourceBytes };

  for (let run = 0; run < 2; run += 1) {
    if (run > 0) {
      await page.getByRole('button', { name: 'Mulai Baru' }).click();
      await page.setViewportSize({ width: 360, height: 800 });
      await page.getByRole('button', { name: /aktifkan mode gelap|enable dark mode/i }).click();
    }
    await page.locator('input[type="file"]').first().setInputFiles(fixture);
    await page.getByPlaceholder('Contoh: RAHASIA / DRAFT / SALINAN').fill(`SAMPLE-WATERMARK-${run + 1}`);
    await page.getByRole('button', { name: 'Terapkan Watermark & Nomor Halaman' }).click();
    await page.getByRole('heading', { name: 'Watermark & Nomor Halaman Berhasil Diterapkan' }).waitFor({ state: 'visible', timeout: 30000 });
    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Unduh Dokumen PDF' }).click();
    const download = await downloadPromise;
    const outputBytes = await readFile(await download.path());
    const output = await PDFDocument.load(outputBytes);
    assert.equal(output.getPageCount(), 25);
    assert.ok(outputBytes.byteLength > sourceBytes.byteLength, 'watermark and numbering add PDF content');
  }

  assert.deepEqual(pageErrors, [], `page errors: ${pageErrors.join('; ')}`);
  console.log('Watermark PDF smoke passed twice; output PDFs reopened with all pages and added content.');
} finally {
  await browser.close();
}
