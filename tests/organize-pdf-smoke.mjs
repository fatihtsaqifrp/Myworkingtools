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
  await page.getByPlaceholder('Mau ngapain? Cari alat di sini...').fill('Atur halaman PDF');
  await page.getByRole('button').filter({ hasText: 'Atur halaman PDF' }).first().click();
  await page.getByText(/Langkah: pilih PDF, putar\/hapus\/geser halaman/i).waitFor({ state: 'visible' });
  await page.getByRole('button', { name: 'Coba dengan contoh' }).click();
  await page.getByRole('button', { name: 'Putar Semua (90°)' }).waitFor({ state: 'visible', timeout: 30000 });
  await page.locator('button[title="Putar Kanan 90°"]').nth(1).click();
  await page.getByRole('button', { name: 'Hapus', exact: true }).nth(2).click();
  await page.getByRole('button', { name: 'Simpan Dokumen (3 Halaman)' }).click();
  await page.getByRole('heading', { name: 'Penataan Halaman Selesai' }).waitFor({ state: 'visible', timeout: 30000 });
  const exampleDownloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Unduh Dokumen PDF' }).click();
  const exampleDownload = await exampleDownloadPromise;
  const exampleOutput = await PDFDocument.load(await readFile(await exampleDownload.path()));
  assert.equal(exampleOutput.getPageCount(), 3);
  assert.equal(exampleOutput.getPage(1).getRotation().angle, 90);
  await page.getByRole('button', { name: 'Mulai Baru' }).click();
  await page.getByRole('button', { name: 'Switch to English' }).click();
  await page.getByText(/Steps: choose a PDF, rotate\/delete\/drag pages/i).waitFor({ state: 'visible' });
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
    await page.getByRole('button', { name: 'Putar Semua (90°)' }).waitFor({ state: 'visible' });
    await page.locator('button[title="Putar Kanan 90°"]').nth(1).click();
    await page.getByRole('button', { name: 'Hapus', exact: true }).nth(2).click();
    await page.getByRole('button', { name: 'Simpan Dokumen (24 Halaman)' }).click();
    await page.getByRole('heading', { name: 'Penataan Halaman Selesai' }).waitFor({ state: 'visible', timeout: 30000 });
    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Unduh Dokumen PDF' }).click();
    const download = await downloadPromise;
    const output = await PDFDocument.load(await readFile(await download.path()));
    assert.equal(output.getPageCount(), 24);
    assert.equal(output.getPage(1).getRotation().angle, 90, 'second page rotation is preserved');
  }

  assert.deepEqual(pageErrors, [], `page errors: ${pageErrors.join('; ')}`);
  console.log('Organize PDF smoke passed twice; each output reopened with 24 pages and page 2 rotated.');
} finally {
  await browser.close();
}
