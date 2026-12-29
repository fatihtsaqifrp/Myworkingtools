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
  const uploads = [];
  const ocrRequests = [];
  const pageErrors = [];
  page.on('request', (request) => {
    if (request.method() === 'POST' && ['/api/convert-cloud', '/api/remove-background-cloud'].some((path) => request.url().includes(path))) uploads.push(request.url());
    if (request.method() === 'POST' && request.url().includes('/api/ocr')) ocrRequests.push(request.url());
  });
  page.on('pageerror', (error) => pageErrors.push(error.message));
  await page.goto(process.env.SMOKE_URL ?? 'http://127.0.0.1:10000/', { waitUntil: 'networkidle' });

  await page.getByPlaceholder('Mau ngapain? Cari alat di sini...').fill('Hapus latar foto');
  await page.getByRole('button').filter({ hasText: 'Hapus latar foto' }).first().click();
  await page.locator('input[type="file"]').first().setInputFiles({
    name: 'sample.png',
    mimeType: 'image/png',
    buffer: await readFile('test-fixtures/sample.png'),
  });
  assert.equal(await page.getByRole('button', { name: /Lokal · Gratis/ }).getAttribute('aria-pressed'), 'true');
  await page.route('**/api/withoutbg/credits', route => route.fulfill({ json: { credit: 0, expiration_date: '2099-01-01' } }), { times: 1 });
  const cloud = page.getByRole('button', { name: /Cloud · withoutBG/ });
  await cloud.click();
  await page.getByText('Lanjut gratis di perangkat ini').click();
  assert.equal(await page.locator('input[type="file"]').first().evaluate(input => input.files.length), 1);
  assert.equal(uploads.length, 0);
  await cloud.click();
  await page.getByLabel(/Saya setuju mengirim foto ke withoutBG/i).waitFor();
  const backgroundAction = page.getByRole('button', { name: /Hapus latar · 1 kredit per foto/ });
  await backgroundAction.click();
  await page.waitForTimeout(150);
  assert.equal(uploads.length, 0, 'background image must not be uploaded before consent');
  await page.getByLabel(/Saya setuju mengirim foto ke withoutBG/i).check();
  await backgroundAction.click();
  await page.getByRole('link', { name: /^Unduh/ }).first().waitFor({ state: 'visible', timeout: 30_000 });
  assert.equal(uploads.filter((url) => url.includes('/api/remove-background-cloud')).length, 1);

  await page.getByRole('button', { name: 'Kembali ke Hasil pencarian', exact: true }).click();
  await page.getByPlaceholder('Mau ngapain? Cari alat di sini...').fill('Konversi dokumen');
  await page.getByRole('button').filter({ hasText: 'Konversi dokumen' }).first().click();
  await page.locator('input[type="file"]').first().setInputFiles({
    name: 'text.pdf',
    mimeType: 'application/pdf',
    buffer: await readFile('test-fixtures/text.pdf'),
  });
  await page.getByLabel(/Konversi dengan CloudConvert/).check();
  const convertAction = page.getByRole('button', { name: 'Konversi ke Word (.docx)' });
  assert.equal(await convertAction.isDisabled(), true, 'external conversion must require consent');
  assert.equal(uploads.filter((url) => url.includes('/api/convert-cloud')).length, 0);
  await page.getByLabel(/Saya setuju mengirim file ini ke layanan pihak ketiga/).check();
  await convertAction.click();
  await page.getByRole('status').filter({ hasText: 'Konversi selesai' }).waitFor({ state: 'visible', timeout: 30_000 });
  assert.equal(uploads.filter((url) => url.includes('/api/convert-cloud')).length, 1);

  await page.getByRole('button', { name: 'Kembali ke Hasil pencarian', exact: true }).click();
  await page.getByPlaceholder('Mau ngapain? Cari alat di sini...').fill('Konversi dokumen');
  await page.getByRole('button').filter({ hasText: 'Konversi dokumen' }).first().click();
  await page.locator('input[type="file"]').first().setInputFiles({
    name: 'scan.pdf',
    mimeType: 'application/pdf',
    buffer: await readFile('test-fixtures/scan.pdf'),
  });
  await page.getByLabel('Cara konversi').selectOption('editable');
  const ocrConvertAction = page.getByRole('button', { name: 'Konversi ke Word (.docx)' });
  assert.equal(await ocrConvertAction.isDisabled(), true, 'OCR conversion must require consent');
  assert.equal(ocrRequests.length, 0);
  await page.getByLabel(/Saya setuju mengirim file ini ke layanan pihak ketiga/).check();
  await ocrConvertAction.click();
  try {
    await page.getByRole('status').filter({ hasText: 'Konversi selesai' }).waitFor({ state: 'visible', timeout: 30_000 });
  } catch (error) {
    console.error('OCR conversion after mocked request:', await page.locator('body').innerText());
    throw error;
  }
  assert.equal(ocrRequests.length, 1);
  assert.deepEqual(pageErrors, [], `page errors: ${pageErrors.join('; ')}`);
  console.log('Third-party upload consent smoke passed: withoutBG, CloudConvert and OCR make no file request until consent, then mocked production paths succeed.');
} finally {
  await browser.close();
}
