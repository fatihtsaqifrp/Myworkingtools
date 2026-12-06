import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import * as XLSX from 'xlsx';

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
  await page.getByPlaceholder('Mau ngapain? Cari alat di sini...').fill('Gabungkan Excel atau CSV');
  await page.getByRole('button').filter({ hasText: 'Gabungkan Excel atau CSV' }).first().click();
  const input = page.locator('input[type="file"]').first();
  const files = await Promise.all(['rows-a.csv', 'rows-b.csv'].map(async (name) => ({
    name,
    mimeType: 'text/csv',
    buffer: await readFile(`test-fixtures/${name}`),
  })));

  await page.getByRole('button', { name: 'Coba dengan contoh' }).click();
  await page.getByRole('button', { name: 'Baca kolom untuk deduplikasi' }).click();
  const exampleDedupe = page.getByLabel('Hapus duplikat berdasarkan kolom');
  await exampleDedupe.waitFor({ state: 'visible' });
  await exampleDedupe.selectOption('Nama');
  const exampleDownloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Gabungkan dan unduh' }).click();
  const exampleDownload = await exampleDownloadPromise;
  const exampleWorkbook = XLSX.read(await readFile(await exampleDownload.path()), { type: 'buffer' });
  const exampleRows = XLSX.utils.sheet_to_json(exampleWorkbook.Sheets.Master, { header: 1 });
  assert.equal(exampleRows.length, 4, 'example output keeps three unique people');
  assert.deepEqual(exampleRows.slice(1).map((row) => row[0]), ['Siti Aminah', 'Budi Santoso', 'Dewi Putri']);

  for (let run = 0; run < 2; run += 1) {
    await input.setInputFiles(files);
    if (run === 1) {
      await page.getByRole('button', { name: 'Baca kolom untuk deduplikasi' }).click();
      const dedupe = page.getByLabel('Hapus duplikat berdasarkan kolom');
      await dedupe.waitFor({ state: 'visible' });
      await dedupe.selectOption('Name');
      await page.getByLabel('Rapikan kapitalisasi').selectOption('title');
      await page.setViewportSize({ width: 360, height: 800 });
      await page.getByRole('button', { name: /aktifkan mode gelap|enable dark mode/i }).click();
    }

    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Gabungkan dan unduh' }).click();
    const download = await downloadPromise;
    const output = XLSX.read(await readFile(await download.path()), { type: 'buffer' });
    const rows = XLSX.utils.sheet_to_json(output.Sheets.Master, { header: 1 });
    assert.deepEqual(rows[0], ['Name', 'Amount']);
    assert.equal(rows.length, run === 0 ? 4 : 3, 'output contains expected data rows');
    if (run === 1) assert.deepEqual(rows.slice(1).map((row) => row[0]), ['Sample A', 'Sample B']);
  }

  assert.deepEqual(pageErrors, [], `page errors: ${pageErrors.join('; ')}`);
  console.log('Spreadsheet smoke passed twice: XLSX output reopened, merged 3 rows, then deduplicated and normalized in mobile/dark mode.');
} finally {
  await browser.close();
}
