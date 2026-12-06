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
  const pageErrors = [];
  const aiRequests = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));
  page.on('request', (request) => { if (request.url().includes('/api/ai/research')) aiRequests.push(request); });
  await page.goto(process.env.SMOKE_URL ?? 'http://127.0.0.1:10000/', { waitUntil: 'networkidle' });
  await page.getByPlaceholder('Mau ngapain? Cari alat di sini...').fill('AI Research Studio');
  await page.getByRole('button').filter({ hasText: 'AI Research Studio' }).first().click();
  await page.getByText(/jangan kirim data rahasia.*informasi keuangan pribadi/i).waitFor({ state: 'visible' });
  await page.locator('input[type="file"]').first().setInputFiles({
    name: 'text.pdf',
    mimeType: 'application/pdf',
    buffer: await readFile('test-fixtures/text.pdf'),
  });
  await page.getByText('text.pdf', { exact: true }).waitFor({ state: 'visible', timeout: 30000 });
  assert.equal(aiRequests.length, 0, 'importing and extracting source files must stay local');
  await page.getByRole('tab', { name: 'Rangkuman' }).click();
  const summaryButton = page.getByRole('button', { name: 'Buat rangkuman' });
  assert.equal(await summaryButton.isDisabled(), true, 'analysis is blocked until explicit consent');
  await page.getByLabel(/Saya paham sumber pilihan saya akan dikirim/i).check();
  await page.getByRole('button', { name: 'Buat rangkuman' }).click();
  await page.getByRole('alert').waitFor({ state: 'visible', timeout: 30000 });
  assert.equal(aiRequests.length, 1, 'only the user-initiated analysis sends the source');
  const payload = JSON.parse(aiRequests[0].postData() ?? '{}');
  assert.match(payload.context, /Synthetic fixture PDF/);
  assert.match(await page.getByRole('alert').innerText(), /GEMINI_RESEARCH_API_KEY/);
  assert.deepEqual(pageErrors, [], `page errors: ${pageErrors.join('; ')}`);
  console.log('Research Studio smoke passed on the production build: sources stay local until analysis is requested, and missing-key error is clear.');
} finally {
  await browser.close();
}
