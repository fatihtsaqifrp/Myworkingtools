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

  for (const language of [
    { conversion: 'Konversi', password: 'Password admin', submit: 'Terapkan Global', expected: 'Pengaturan tema global belum aktif. Admin perlu mengatur THEME_ADMIN_KEY di server.' },
    { conversion: 'Convert', password: 'Admin password', submit: 'Apply globally', expected: 'Global theme settings are not enabled. An admin must configure THEME_ADMIN_KEY on the server.' },
  ]) {
    if (language.conversion === 'Convert') await page.getByRole('button', { name: 'Switch to English' }).click();
    const conversionButton = page.getByRole('button', { name: language.conversion, exact: true });
    for (let click = 0; click < 3; click += 1) await conversionButton.click();
    const dialog = page.getByRole('dialog');
    await dialog.waitFor({ state: 'visible' });
    await dialog.getByLabel(language.password).fill('synthetic-password');
    await dialog.getByRole('button', { name: language.submit, exact: true }).click();
    assert.equal(await page.getByRole('alert').innerText(), language.expected);
    await dialog.getByRole('button', { name: language.conversion === 'Convert' ? 'Close' : 'Tutup' }).click();
  }

  assert.deepEqual(pageErrors, [], `page errors: ${pageErrors.join('; ')}`);
  console.log('Theme admin UI smoke passed in Indonesian and English when no server admin key is configured.');
} finally {
  await browser.close();
}
