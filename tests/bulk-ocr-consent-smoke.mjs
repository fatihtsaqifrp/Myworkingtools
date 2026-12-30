import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright';

const browser = await chromium.launch({
  headless: true,
  ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH } : {}),
  args: ['--no-sandbox'],
});

try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const apiRequests = [];
  const pageErrors = [];
  page.on('request', (request) => { if (request.url().includes('/api/ocr')) apiRequests.push(request); });
  page.on('pageerror', (error) => pageErrors.push(error.message));
  await page.goto(process.env.SMOKE_URL ?? 'http://127.0.0.1:10000/', { waitUntil: 'networkidle' });
  await page.getByPlaceholder('Mau ngapain? Cari alat di sini...').fill('Ambil teks dari gambar');
  await page.getByRole('button').filter({ hasText: 'Ambil teks dari gambar' }).first().click();
  await page.getByLabel('Mesin OCR').selectOption('space');
  await page.locator('input[type="file"]').first().setInputFiles({
    name: 'sample.png',
    mimeType: 'image/png',
    buffer: await readFile('test-fixtures/sample.png'),
  });
  await page.getByRole('button', { name: 'Ekstrak teks dan unduh TXT' }).click();
  await page.waitForTimeout(150);
  assert.equal(apiRequests.length, 0, 'OCR must not send before explicit consent');
  await page.getByLabel(/Saya setuju mengirim gambar pilihan ke OCR\.space/i).check();
  await page.getByRole('button', { name: 'Ekstrak teks dan unduh TXT' }).click();
  await page.locator('textarea[readonly]').waitFor({ state: 'visible', timeout: 30_000 });
  assert.equal(apiRequests.length, 1);
  assert.match(await page.locator('textarea[readonly]').inputValue(), /MOCK OCR TEXT/);
  assert.deepEqual(pageErrors, [], `page errors: ${pageErrors.join('; ')}`);
  console.log('Bulk OCR production consent smoke passed: zero requests before consent, one mocked request and result after consent.');
} finally {
  await browser.close();
}
