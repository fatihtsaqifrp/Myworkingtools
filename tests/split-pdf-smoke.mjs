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
  await page.getByPlaceholder('Mau ngapain? Cari alat di sini...').fill('Pisahkan PDF');
  await page.getByRole('button').filter({ hasText: 'Pisahkan PDF' }).first().click();
  await page.getByText(/Langkah: pilih PDF, pilih rentang atau jumlah halaman/i).waitFor({ state: 'visible' });
  await page.getByRole('button', { name: 'Coba dengan contoh' }).click();
  await page.getByRole('button', { name: 'Pisahkan Dokumen & Buat File ZIP' }).click();
  await page.getByRole('heading', { name: 'Pemisahan Dokumen Selesai' }).waitFor({ state: 'visible', timeout: 30000 });
  const exampleDownloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Unduh File ZIP' }).click();
  const exampleDownload = await exampleDownloadPromise;
  const exampleZip = await JSZip.loadAsync(await readFile(await exampleDownload.path()));
  const examplePdfs = Object.keys(exampleZip.files).filter((name) => name.endsWith('.pdf'));
  assert.equal(examplePdfs.length, 1);
  assert.equal((await PDFDocument.load(await exampleZip.file(examplePdfs[0]).async('uint8array'))).getPageCount(), 3);
  await page.getByRole('button', { name: 'Mulai Baru' }).click();
  await page.getByRole('button', { name: 'Switch to English' }).click();
  await page.getByText(/Steps: choose a PDF, select a page range/i).waitFor({ state: 'visible' });
  await page.getByRole('button', { name: 'Try an example' }).waitFor({ state: 'visible' });
  await page.getByRole('button', { name: 'Ganti ke Bahasa Indonesia' }).click();
  const fixture = { name: 'many-pages.pdf', mimeType: 'application/pdf', buffer: await readFile('test-fixtures/many-pages.pdf') };

  for (let run = 0; run < 2; run += 1) {
    if (run > 0) {
      await page.getByRole('button', { name: 'Mulai Baru' }).click();
      await page.setViewportSize({ width: 360, height: 800 });
      await page.getByRole('button', { name: /aktifkan mode gelap|enable dark mode/i }).click();
    }
    await page.locator('input[type="file"]').setInputFiles(fixture);
    await page.getByText('Rentang Halaman', { exact: true }).click();
    await page.getByPlaceholder('Contoh: 1-5, 8, 10-20').fill(run === 0 ? '2, 4-5' : '1-2');
    await page.getByRole('button', { name: 'Pisahkan Dokumen & Buat File ZIP' }).click();
    await page.getByRole('heading', { name: 'Pemisahan Dokumen Selesai' }).waitFor({ state: 'visible', timeout: 30000 });
    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Unduh File ZIP' }).click();
    const download = await downloadPromise;
    const zip = await JSZip.loadAsync(await readFile(await download.path()));
    const pdfNames = Object.keys(zip.files).filter((name) => name.endsWith('.pdf')).sort();
    assert.equal(pdfNames.length, run === 0 ? 2 : 1);
    const pageCounts = await Promise.all(pdfNames.map(async (name) => (await PDFDocument.load(await zip.file(name).async('uint8array'))).getPageCount()));
    assert.deepEqual(pageCounts, run === 0 ? [1, 2] : [2]);
  }

  assert.deepEqual(pageErrors, [], `page errors: ${pageErrors.join('; ')}`);
  console.log('Split PDF smoke passed twice; range outputs reopened and had the expected page counts.');
} finally {
  await browser.close();
}
