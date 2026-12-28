import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/api/theme', route => route.fulfill({ json: { theme: 'default' } }));
  await page.routeWebSocket('**/ws/theme', () => {});
  await page.goto(process.env.SMOKE_URL ?? 'http://127.0.0.1:5173/');
  await page.locator('.directory-banner').waitFor();
  const cards = page.locator('.tool-card');
  const count = await cards.count();
  assert.ok(count > 0);
  await page.locator('.directory-side button').filter({ hasText: /^PDF/ }).click();
  assert.ok(await cards.count() < count);
  await page.locator('#open-merge + button').click();
  await page.getByRole('button', { name: 'Switch to English' }).click();
  await page.getByRole('button', { name: 'List', exact: true }).click();
  const search = page.getByRole('searchbox');
  await search.fill('Gabungkan PDF');
  await page.keyboard.press('Control+k');
  await page.getByRole('combobox', { name: '' }).fill('calculator');
  await page.keyboard.press('Escape');
  assert.equal(await search.inputValue(), 'Gabungkan PDF');
  assert.equal(await search.evaluate(el => document.activeElement === el), true);
  await page.locator('#open-merge').click();
  await page.locator('.upload-zone').waitFor();
  await page.locator('.tool-back').click();
  assert.equal(await search.inputValue(), 'Gabungkan PDF');
  assert.equal(await page.locator('#open-merge').evaluate(el => document.activeElement === el), true);
  await page.locator('.theme-toggle').click();
  await page.setViewportSize({ width: 320, height: 720 });
  const filter = page.locator('.directory-toolbar select');
  for (const value of ['favorites', 'recent']) {
    await filter.selectOption(value);
    assert.equal(await cards.count(), 1);
    assert.equal(await cards.first().getAttribute('id'), 'open-merge');
  }
  await filter.selectOption('');
  assert.equal(await cards.count(), count);
  await page.getByRole('button', { name: 'Grid', exact: true }).click();
  await page.addStyleTag({ content: 'html {font-size: 32px !important}' });
  assert.ok(await page.evaluate(() => document.body.scrollWidth <= innerWidth));
  await search.fill('zzzzzz-empty');
  assert.equal(await cards.count(), 0);
  const wave = page.locator('.buddy-wave');
  assert.equal(await wave.evaluate(el => el.getAnimations().length), 0);
  assert.equal(await page.locator('.folder-buddy').getAttribute('data-empty'), 'true');
  await search.fill('PDF');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.waitForFunction(() => document.querySelector('.buddy-wave').getAnimations().some(a => a.playState === 'running'));
  const playback = page.locator('.seasonal-backdrop-playback');
  await playback.click();
  assert.equal(await wave.evaluate(el => getComputedStyle(el).animationPlayState), 'paused');
  await playback.click();
  assert.equal(await wave.evaluate(el => getComputedStyle(el).animationPlayState), 'running');
  await page.waitForFunction(() => getComputedStyle(document.querySelector('.lens-eye')).opacity === '1');
  await search.fill('');
  await search.blur();
  await page.waitForFunction(() => getComputedStyle(document.querySelector('.lens-eye')).opacity === '0');
  assert.deepEqual(errors, []);
  console.log('Dashboard navigation, preferences, keyboard return and narrow layout passed.');
} finally {
  await browser.close();
}
