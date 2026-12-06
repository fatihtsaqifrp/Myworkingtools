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
  await page.getByPlaceholder('Mau ngapain? Cari alat di sini...').fill('Buat QR atau barcode');
  await page.getByRole('button').filter({ hasText: 'Buat QR atau barcode' }).first().click();

  for (let run = 0; run < 2; run += 1) {
    await page.getByLabel('Satu nilai per baris').fill('SAMPLE-001\nSAMPLE-002');
    if (run === 1) {
      await page.getByLabel('Jenis kode').selectOption('barcode');
      await page.setViewportSize({ width: 360, height: 800 });
      await page.getByRole('button', { name: /aktifkan mode gelap|enable dark mode/i }).click();
    }
    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Buat 2 kode dan unduh PDF' }).click();
    const download = await downloadPromise;
    const bytes = await readFile(await download.path());
    assert.ok(bytes.byteLength > 0);
    const output = await PDFDocument.load(bytes);
    assert.equal(output.getPageCount(), 1, 'two codes fit on one output page');
  }

  assert.deepEqual(pageErrors, [], `page errors: ${pageErrors.join('; ')}`);
  console.log('QR/barcode generator smoke passed twice; both outputs reopened as one-page PDFs.');
} finally {
  await browser.close();
}
