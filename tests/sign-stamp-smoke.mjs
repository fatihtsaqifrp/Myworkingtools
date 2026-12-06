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
  await page.getByPlaceholder('Mau ngapain? Cari alat di sini...').fill('Tanda tangan PDF');
  await page.getByRole('button').filter({ hasText: 'Tanda tangan PDF' }).first().click();
  await page.getByText(/Langkah: pilih PDF, pilih gambar\/manual\/teks/i).waitFor({ state: 'visible' });
  await page.getByRole('button', { name: 'Coba dengan contoh' }).click();
  await page.getByPlaceholder('Contoh: APPROVED / LUNAS').waitFor({ state: 'visible', timeout: 30000 });
  const exampleInput = page.getByPlaceholder('Contoh: APPROVED / LUNAS');
  await exampleInput.fill('CONTOH');
  await page.getByRole('button', { name: 'Bubuhkan ke Halaman 1 & Simpan PDF' }).click();
  await page.getByRole('heading', { name: 'Tanda Tangan Berhasil Disematkan' }).waitFor({ state: 'visible', timeout: 30000 });
  const exampleDownloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Unduh Dokumen PDF' }).click();
  const exampleDownload = await exampleDownloadPromise;
  assert.equal((await PDFDocument.load(await readFile(await exampleDownload.path()))).getPageCount(), 1);
  await page.getByRole('button', { name: 'Mulai Baru' }).click();
  await page.getByRole('button', { name: 'Switch to English' }).click();
  await page.getByText(/Steps: choose a PDF, choose image\/draw\/text/i).waitFor({ state: 'visible' });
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
    await page.getByRole('button', { name: 'Stempel', exact: true }).click();
    await page.getByPlaceholder('Contoh: APPROVED / LUNAS').fill(`SAMPLE-${run + 1}`);
    await page.getByRole('button', { name: 'Bubuhkan ke Halaman 1 & Simpan PDF' }).click();
    await page.getByRole('heading', { name: 'Tanda Tangan Berhasil Disematkan' }).waitFor({ state: 'visible', timeout: 30000 });
    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Unduh Dokumen PDF' }).click();
    const download = await downloadPromise;
    const outputBytes = await readFile(await download.path());
    const output = await PDFDocument.load(outputBytes);
    assert.equal(output.getPageCount(), 25);
    assert.ok(outputBytes.byteLength > sourceBytes.byteLength, 'stamp adds content to the output PDF');
  }

  assert.deepEqual(pageErrors, [], `page errors: ${pageErrors.join('; ')}`);
  console.log('Sign/stamp smoke passed twice; output PDFs reopened with all pages and embedded stamp content.');
} finally {
  await browser.close();
}
