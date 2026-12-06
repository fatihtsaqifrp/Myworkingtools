import assert from 'node:assert/strict';
import { mkdir, readFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import { PDFDocument, StandardFonts } from 'pdf-lib';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';

const browser = await chromium.launch({
  headless: true,
  ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH } : {}),
  args: ['--no-sandbox'],
});

async function extractText(bytes) {
  const pdf = await getDocument({ data: new Uint8Array(bytes), useSystemFonts: true }).promise;
  const page = await pdf.getPage(1);
  const content = await page.getTextContent();
  await pdf.cleanup();
  return content.items.map((item) => item.str).join(' ');
}

try {
  const source = await PDFDocument.create();
  const font = await source.embedFont(StandardFonts.Helvetica);
  const sourcePage = source.addPage([612, 792]);
  sourcePage.drawText('SECRET-SYNTHETIC-654321', { x: 150, y: 500, size: 16, font });
  const secretPdf = await source.save();

  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const pageErrors = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));
  await page.goto(process.env.SMOKE_URL ?? 'http://127.0.0.1:5173/', { waitUntil: 'networkidle' });
  await page.getByPlaceholder('Mau ngapain? Cari alat di sini...').fill('Sensor atau buka PDF');
  await page.getByRole('button').filter({ hasText: 'Sensor atau buka PDF' }).first().click();
  await mkdir('test-artifacts/redaction-after', { recursive: true });
  await page.screenshot({ path: 'test-artifacts/redaction-after/protect-desktop-light.png', fullPage: true });
  for (const visualCase of [
    { viewport: { width: 1280, height: 900 }, name: 'desktop-dark', dark: true },
    { viewport: { width: 360, height: 800 }, name: 'mobile-light', dark: false },
    { viewport: { width: 360, height: 800 }, name: 'mobile-dark', dark: true },
  ]) {
    const visualPage = await browser.newPage({ viewport: visualCase.viewport });
    await visualPage.goto(process.env.SMOKE_URL ?? 'http://127.0.0.1:5173/', { waitUntil: 'networkidle' });
    if (visualCase.dark) await visualPage.getByRole('button', { name: /aktifkan mode gelap|enable dark mode/i }).click();
    await visualPage.getByPlaceholder('Mau ngapain? Cari alat di sini...').fill('Sensor atau buka PDF');
    await visualPage.getByRole('button').filter({ hasText: 'Sensor atau buka PDF' }).first().click();
    await visualPage.screenshot({ path: `test-artifacts/redaction-after/protect-${visualCase.name}.png`, fullPage: true });
    await visualPage.close();
  }
  await page.locator('input[type="file"]').first().setInputFiles({
    name: 'synthetic-secret.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from(secretPdf),
  });
  await page.getByText('Atur Kotak Sensor (Halaman 1 dari 1)').waitFor({ state: 'visible' });
  await page.getByRole('button', { name: 'Terapkan Sensor & Simpan PDF' }).click();
  await page.getByRole('heading', { name: 'Sensor Dokumen Selesai' }).waitFor({ state: 'visible', timeout: 30000 });
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Unduh Dokumen PDF' }).click();
  const download = await downloadPromise;
  const outputPdf = await readFile(await download.path());
  const reopened = await getDocument({ data: new Uint8Array(outputPdf), useSystemFonts: true }).promise;
  assert.equal(reopened.numPages, 1);
  const outputText = await extractText(outputPdf);
  assert.ok(!outputText.includes('SECRET-SYNTHETIC-654321'), `sensitive source text must be removed; extracted: ${outputText}`);
  assert.deepEqual(pageErrors, [], `page errors: ${pageErrors.join('; ')}`);
  console.log('PDF redaction security smoke passed: the exported page reopens and sensitive text cannot be extracted.');
} finally {
  await browser.close();
}
