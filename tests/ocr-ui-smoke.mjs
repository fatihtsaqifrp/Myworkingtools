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
  page.on('pageerror', (error) => pageErrors.push(error.message));
  await page.goto(process.env.SMOKE_URL ?? 'http://127.0.0.1:10000/', { waitUntil: 'networkidle' });
  await page.getByPlaceholder('Mau ngapain? Cari alat di sini...').fill('Ekstrak teks dari PDF');
  await page.getByRole('button').filter({ hasText: 'Ekstrak teks dari PDF' }).first().click();
  const fixture = { name: 'scan.pdf', mimeType: 'application/pdf', buffer: await readFile('test-fixtures/scan.pdf') };

  for (let run = 0; run < 2; run += 1) {
    if (run > 0) {
      await page.getByRole('button', { name: 'Ganti File' }).click();
      await page.setViewportSize({ width: 360, height: 800 });
      await page.getByRole('button', { name: /aktifkan mode gelap|enable dark mode/i }).click();
    }
    await page.locator('input[type="file"]').first().setInputFiles(fixture);
    await page.getByRole('button', { name: 'Mulai OCR dengan OCR.space' }).click();
    await page.getByRole('alert').waitFor({ state: 'visible', timeout: 30000 });
    assert.match(await page.getByRole('alert').innerText(), /OCR\.space belum dikonfigurasi.*OCR_SPACE_API_KEY/i);
  }

  assert.deepEqual(pageErrors, [], `page errors: ${pageErrors.join('; ')}`);
  console.log('OCR UI smoke passed twice without a service key; the interface gave the clear server setup instruction and made no success claim.');
} finally {
  await browser.close();
}
