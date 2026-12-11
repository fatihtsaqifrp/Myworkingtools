import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const base = process.env.SMOKE_URL ?? 'http://127.0.0.1:10000/';
const url = new URL('/web-arcade', base);
const browser = await chromium.launch();

try {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await context.addInitScript(() => {
    if (!localStorage.getItem('fwt-language')) localStorage.setItem('fwt-language', 'en');
  });
  const page = await context.newPage();
  page.setDefaultTimeout(10_000);
  const pageErrors = [];
  page.on('pageerror', error => pageErrors.push(error.message));
  const requests = [];
  await context.route('https://lifesim.com/**', async route => {
    requests.push(route.request().url());
    await route.fulfill({
      contentType: 'text/html',
      headers: { 'Content-Security-Policy': 'frame-ancestors *' },
      body: '<h1>LifeSim embed fixture</h1>',
    });
  });

  const dashboard = await page.goto(base);
  assert.equal(dashboard.headers()['cross-origin-embedder-policy'], 'require-corp');
  await page.getByRole('searchbox').fill('Games');
  await page.getByRole('button', { name: /Games Play Sudoku/ }).click();
  const menu = page.getByRole('navigation', { name: 'Mini Games' });
  assert.equal(await menu.getByRole('button', { name: 'Local Games' }).getAttribute('aria-current'), 'page');
  const [arcade] = await Promise.all([
    page.waitForNavigation(),
    menu.getByRole('button', { name: 'Web Game Collection (Embed)' }).click(),
  ]);
  assert.equal(page.url(), url.href);
  assert.equal(arcade.headers()['cross-origin-embedder-policy'], 'unsafe-none');
  assert.match(arcade.headers()['content-security-policy'], /frame-src https:\/\/lifesim\.com\/embed\//);
  assert.equal(await page.evaluate(() => crossOriginIsolated), false);
  await page.getByText('242 results').waitFor();
  await page.getByRole('button', { name: 'Show more games' }).click();
  assert.equal(await page.getByRole('button', { name: /^Favorite · / }).count(), 60);

  const filters = page.getByRole('group', { name: 'Filter by category' });
  await filters.getByRole('button', { name: '2 Players', exact: true }).click();
  await page.getByText('13 results').waitFor();
  const search = page.getByRole('searchbox', { name: 'Search games' });
  await search.fill('skakmat');
  await page.getByText('1 result', { exact: true }).waitFor();
  const favorite = page.getByRole('button', { name: 'Favorite · Chess', exact: true });
  await favorite.click();
  assert.equal(await favorite.getAttribute('aria-pressed'), 'true');
  await page.reload();
  await page.getByRole('heading', { name: 'Favorites', exact: true }).waitFor();
  assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem('fwt_embed_game_favorites'))), ['chess']);

  await search.fill('kecepatan mengetik');
  await page.getByRole('button', { name: 'Pick a random game' }).click();
  await page.getByRole('heading', { name: 'Typing test' }).waitFor();
  assert.equal(await page.locator('iframe').count(), 0);
  assert.deepEqual(requests, []);
  const newTab = page.getByRole('link', { name: 'Open in a new tab' });
  assert.equal(await newTab.getAttribute('href'), 'https://lifesim.com/typing-test');
  assert.equal(await newTab.getAttribute('rel'), 'noopener noreferrer');

  await page.getByRole('button', { name: 'Load game from LifeSim' }).click();
  const frame = page.locator('iframe');
  assert.equal(await frame.getAttribute('sandbox'), 'allow-scripts allow-same-origin');
  assert.equal(await frame.getAttribute('referrerpolicy'), 'no-referrer');
  await frame.contentFrame().getByRole('heading', { name: 'LifeSim embed fixture' }).waitFor();
  assert.deepEqual(requests, ['https://lifesim.com/embed/typing-test']);
  const fullscreen = page.getByRole('button', { name: 'Fullscreen', exact: true });
  await fullscreen.click();
  await Promise.any([
    page.waitForFunction(() => Boolean(document.fullscreenElement)),
    page.getByText(/Fullscreen is unavailable/).waitFor(),
  ]);
  if (await page.evaluate(() => Boolean(document.fullscreenElement))) {
    await page.evaluate(() => document.exitFullscreen());
  }
  assert.equal(await page.getByRole('link', { name: 'LifeSim', exact: true }).getAttribute('href'), 'https://lifesim.com/typing-test');

  await page.getByRole('button', { name: 'Back to collection' }).click();
  assert.equal(await search.inputValue(), 'kecepatan mengetik');
  assert.equal(await page.locator('iframe').count(), 0);
  await page.getByRole('button', { name: 'Ganti ke Bahasa Indonesia' }).click();
  await page.getByRole('heading', { name: 'Koleksi Game Web', exact: true }).waitFor();
  await page.getByRole('searchbox', { name: 'Cari game' }).fill('length of typed sentence no result');
  await page.getByText('0 hasil').waitFor();
  assert.equal(await page.getByRole('button', { name: 'Pilih game acak' }).isDisabled(), true);

  const [multiplayer] = await Promise.all([
    page.waitForNavigation(),
    menu.getByRole('button', { name: 'Multiplayer', exact: true }).click(),
  ]);
  await page.getByRole('heading', { name: 'Mini Games Multiplayer', exact: true }).waitFor();
  assert.equal(multiplayer.headers()['cross-origin-embedder-policy'], 'require-corp');
  assert.deepEqual(pageErrors, []);
  console.log('Web Arcade catalog, mobile navigation, bilingual search, favorites, consent, iframe, fullscreen and isolated route passed.');
} finally {
  await browser.close();
}
