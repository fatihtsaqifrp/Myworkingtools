import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import { PDFDocument } from 'pdf-lib';

const baseUrl = process.env.SMOKE_URL ?? 'http://127.0.0.1:5173/';
const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH;
const browser = await chromium.launch({ headless: true, ...(executablePath ? { executablePath } : {}), args: ['--no-sandbox'] });

try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const pageErrors = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));
  await page.goto(baseUrl, { waitUntil: 'networkidle' });
  await page.getByPlaceholder('Mau ngapain? Cari alat di sini...').fill('Gabungkan PDF');
  await page.getByRole('button').filter({ hasText: 'Gabungkan PDF' }).first().click();
  const input = page.locator('input[type="file"]').first();
  const mergeButton = page.getByRole('button').filter({ hasText: /Gabungkan \d+ File PDF/ });
  assert.equal(await mergeButton.count(), 0, 'empty input has no merge action');
  await page.getByRole('button', { name: 'Coba dengan contoh' }).click();
  await mergeButton.waitFor({ state: 'visible' });
  assert.match(await page.getByText(/2 file dipilih/).innerText(), /2 file dipilih/);
  const exampleDownloadPromise = page.waitForEvent('download');
  await mergeButton.click();
  const exampleDownload = await exampleDownloadPromise;
  const examplePath = await exampleDownload.path();
  assert.ok(examplePath, 'example download has a file path');
  const exampleResult = await PDFDocument.load(await readFile(examplePath));
  assert.equal(exampleResult.getPageCount(), 2, 'example PDFs merge into a two-page result');
  await page.getByRole('button', { name: 'Mulai Baru' }).click();
  await page.getByRole('button', { name: 'Switch to English' }).click();
  await page.getByText('Choose at least two PDFs, arrange them, then merge into one file.', { exact: true }).waitFor({ state: 'visible' });
  await page.getByRole('button', { name: 'Try an example' }).waitFor({ state: 'visible' });
  await page.getByRole('button', { name: 'Ganti ke Bahasa Indonesia' }).click();
  const fixtureNames = ['text.pdf', 'many-pages.pdf'];
  const fixtureFiles = await Promise.all(fixtureNames.map(async (name) => ({
    name,
    mimeType: 'application/pdf',
    buffer: await readFile(`test-fixtures/${name}`),
  })));

  for (let run = 0; run < 2; run += 1) {
    await input.setInputFiles(fixtureFiles);
    await mergeButton.waitFor({ state: 'visible' });
    const downloadPromise = page.waitForEvent('download');
    await mergeButton.click();
    const download = await downloadPromise;
    const outputPath = await download.path();
    assert.ok(outputPath, 'download file path exists');
    const output = await PDFDocument.load(await readFile(outputPath));
    assert.equal(output.getPageCount(), 26, 'merged PDF has all expected pages');
    if (run === 0) {
      await page.getByRole('button', { name: 'Mulai Baru' }).click();
      await page.setViewportSize({ width: 360, height: 800 });
      await page.getByRole('button', { name: /aktifkan mode gelap|enable dark mode/i }).click();
    }
  }

  assert.deepEqual(pageErrors, [], `page errors: ${pageErrors.join('; ')}`);
  console.log('Merge PDF production smoke passed: example PDFs reopened with 2 pages, then fixture merge passed twice with 26 pages; no page errors.');
} finally {
  await browser.close();
}
