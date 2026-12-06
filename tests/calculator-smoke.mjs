import assert from 'node:assert/strict';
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
  await page.goto(process.env.SMOKE_URL ?? 'http://127.0.0.1:5173/', { waitUntil: 'networkidle' });
  await page.getByPlaceholder('Mau ngapain? Cari alat di sini...').fill('Kalkulator ilmiah');
  await page.getByRole('button').filter({ hasText: 'Kalkulator ilmiah' }).first().click();
  const input = page.getByRole('textbox', { name: 'Ekspresi matematika' });
  const result = page.locator('[aria-live="polite"]').last();

  await page.getByRole('button', { name: 'Coba dengan contoh' }).click();
  assert.equal(await input.inputValue(), 'sin(30) + 2^3');
  await page.getByRole('button', { name: 'Hitung =' }).click();
  assert.equal((await result.innerText()).trim(), '8.5');

  for (let run = 0; run < 2; run += 1) {
    await input.fill('sin(30) + 2^3');
    await page.getByRole('button', { name: 'Hitung =' }).click();
    assert.equal((await result.innerText()).trim(), '8.5');
    await input.fill('2+*3');
    await page.getByRole('button', { name: 'Hitung =' }).click();
    await page.getByRole('alert').waitFor({ state: 'visible' });
    await page.getByRole('button', { name: 'AC', exact: true }).click();
    assert.equal(await input.inputValue(), '');
    if (run === 0) {
      await page.setViewportSize({ width: 360, height: 800 });
      await page.getByRole('button', { name: /aktifkan mode gelap|enable dark mode/i }).click();
    }
  }
  assert.deepEqual(pageErrors, [], `page errors: ${pageErrors.join('; ')}`);
  console.log('Calculator smoke passed twice (desktop/light and mobile/dark): 8.5 result, invalid expression error, and AC reset.');
} finally {
  await browser.close();
}
