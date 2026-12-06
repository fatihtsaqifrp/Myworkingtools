import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright';

const browser = await chromium.launch({
  headless: true,
  ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH } : {}),
  args: ['--no-sandbox'],
});

try {
  const page = await browser.newPage({ viewport: { width: 360, height: 800 } });
  const pageErrors = [];
  const apiRequests = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));
  page.on('request', (request) => { if (/\/api\/ai\/(research|jobs)/.test(request.url())) apiRequests.push(request.url()); });
  await page.goto(process.env.SMOKE_URL ?? 'http://127.0.0.1:10000/', { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: /aktifkan mode gelap|enable dark mode/i }).click();
  await page.getByPlaceholder('Mau ngapain? Cari alat di sini...').fill('AI Research Studio');
  await page.getByRole('button').filter({ hasText: 'AI Research Studio' }).first().click();
  await page.getByText(/jangan kirim data rahasia.*informasi keuangan pribadi/i).waitFor({ state: 'visible' });
  await page.getByRole('button', { name: 'Coba dengan contoh' }).click();
  await page.getByText('Contoh belajar.txt', { exact: true }).waitFor({ state: 'visible' });
  assert.equal(apiRequests.length, 0, 'adding a local synthetic example must not call Gemini');
  await page.locator('input[type="file"]').first().setInputFiles({
    name: 'text.pdf',
    mimeType: 'application/pdf',
    buffer: await readFile('test-fixtures/text.pdf'),
  });
  await page.getByText('text.pdf', { exact: true }).waitFor({ state: 'visible', timeout: 30000 });
  assert.equal(apiRequests.length, 0, 'local source extraction should not call Gemini');
  await page.getByRole('tab', { name: 'Rangkuman' }).click();
  const summaryButton = page.getByRole('button', { name: 'Buat rangkuman' });
  assert.equal(await summaryButton.isDisabled(), true, 'analysis is blocked until explicit consent');
  await page.getByLabel(/Saya paham sumber pilihan saya akan dikirim/i).check();
  await page.getByRole('button', { name: 'Buat rangkuman' }).click();
  await page.getByText('mock success after request 1', { exact: true }).waitFor({ state: 'visible', timeout: 30000 });
  assert.ok(apiRequests.some((url) => url.includes('/api/ai/research')));
  assert.ok(apiRequests.some((url) => /\/api\/ai\/jobs\//.test(url)), 'the UI polls its asynchronous production job');
  assert.deepEqual(pageErrors, [], `page errors: ${pageErrors.join('; ')}`);
  console.log('AI Research production mock passed on mobile/dark: consent-by-action gate, fake Gemini key, async job polling, and result rendering.');
} finally {
  await browser.close();
}
