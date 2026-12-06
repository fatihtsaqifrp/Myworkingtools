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
      await page.getByRole('button', { name: /Pindai Dokumen Lain/ }).click();
      await page.setViewportSize({ width: 360, height: 800 });
      await page.getByRole('button', { name: /aktifkan mode gelap|enable dark mode/i }).click();
    }
    if (run === 0) {
      await page.getByRole('button', { name: 'Coba dengan contoh' }).click();
    } else {
      await page.locator('input[type="file"]').first().setInputFiles(fixture);
    }
    const startButton = page.getByRole('button', { name: 'Mulai OCR dengan OCR.space' });
    assert.equal(await startButton.isDisabled(), true, 'OCR must be blocked until explicit consent');
    await page.getByLabel(/Saya setuju mengirim file ini ke OCR.space/i).check();
    await startButton.click();
    await page.locator('textarea[readonly]').waitFor({ state: 'visible', timeout: 30000 });
    assert.match(await page.locator('textarea[readonly]').inputValue(), /MOCK OCR TEXT/);
  }

  assert.deepEqual(pageErrors, [], `page errors: ${pageErrors.join('; ')}`);
  console.log('OCR UI production smoke passed with a synthetic image example and PDF fixture: consent gate, mocked OCR output, repeat flow, and no page errors.');
} finally {
  await browser.close();
}
