import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined,
  args: ['--no-sandbox'],
});
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  // Isolate the browser schedule from the server's real clock.
  await page.route('**/api/theme', route => route.fulfill({ status: 503 }));
  await page.routeWebSocket('**/ws/theme', () => {});
  await page.clock.install({ time: new Date('2026-12-19T16:59:30Z') });
  await page.goto(process.env.SMOKE_URL ?? 'http://127.0.0.1:5173/', { waitUntil: 'networkidle' });
  const theme = () => page.locator('html').getAttribute('data-theme');
  const quote = page.locator('.theme-quote blockquote');
  assert.equal(await theme(), 'christmas');
  await page.clock.fastForward(31000);
  assert.equal(await theme(), 'mothers-day');
  const art = page.locator('.dashboard-hero .mothers-day-art');
  await art.evaluate(image => image.decode());
  assert.equal(await page.locator('.jasmine-card').count(), await page.locator('.tool-card').count());
  const conversion = page.getByRole('button', { name: 'Konversi', exact: true });
  for (let i = 0; i < 3; i++) await conversion.click();
  const dialog = page.getByRole('dialog');
  assert.ok(await dialog.locator('input[value="mothers-day"]').isChecked());
  await dialog.getByRole('button', { name: 'Tutup' }).click();
  const initial = await quote.innerText();
  await page.clock.fastForward(13000);
  assert.notEqual(await quote.innerText(), initial);
  await page.getByRole('button', { name: 'Jeda', exact: true }).click();
  const paused = await quote.innerText();
  await page.clock.fastForward(13000);
  assert.equal(await quote.innerText(), paused);
  await page.getByRole('button', { name: 'Acak lagi' }).click();
  const shuffled = await quote.innerText();
  assert.notEqual(shuffled, paused);
  await page.getByRole('button', { name: 'Switch to English' }).click();
  assert.notEqual(await quote.innerText(), shuffled);
  await page.getByRole('button', { name: 'Shuffle' }).waitFor();
  await page.locator('.theme-toggle').click();
  for (const width of [320, 390, 768, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    assert.ok(await art.isVisible());
    assert.ok(await page.evaluate(() => document.body.scrollWidth <= innerWidth));
    const heights = await page.locator('.tool-card').evaluateAll(cards => cards.map(card => card.offsetHeight));
    assert.equal(new Set(heights).size, 1);
  }
  await page.clock.fastForward(4 * 86400000);
  assert.equal(await theme(), 'christmas');
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
