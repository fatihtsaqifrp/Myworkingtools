import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const base = process.env.SMOKE_URL ?? 'http://127.0.0.1:10000/';
const url = new URL('/web-arcade', base);
const browser = await chromium.launch();

try {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await context.addInitScript(() => {
    if (window.top !== window) return;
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

  const threadedGames = new Map([
    ['tales-of-the-dying-forest', '8665602'],
    ['escaperun', '8618483'],
    ['pawker', '15579490'],
  ]);
  const isolatedHeaders = {
    'Cross-Origin-Embedder-Policy': 'require-corp',
    'Cross-Origin-Resource-Policy': 'cross-origin',
  };
  await context.route('https://itch.io/embed-upload/**', async route => {
    const requestUrl = route.request().url();
    requests.push(requestUrl);
    const uploadId = new URL(requestUrl).pathname.split('/').at(-1);
    if ([...threadedGames.values()].includes(uploadId)) {
      await route.fulfill({
        contentType: 'text/html',
        headers: isolatedHeaders,
        body: '<iframe src="https://html.itch.zone/html/' + uploadId + '/index.html" allow="cross-origin-isolated"></iframe>',
      });
    } else {
      await route.fulfill({ contentType: 'text/html', body: '<h1>itch.io embed fixture</h1>' });
    }
  });
  await context.route('https://html.itch.zone/html/*/index.html', route => route.fulfill({
    contentType: 'text/html',
    headers: isolatedHeaders,
    body: '<h1>Threaded game fixture</h1>',
  }));

  await context.route(/^https:\/\/itch\.io\/embed\/\d+$/, async route => {
    requests.push(route.request().url());
    await route.fulfill({ contentType: 'text/html', body: '<h1>itch.io download widget fixture</h1>' });
  });

  await page.addInitScript(() => { window.gameDocumentId = Math.random(); });
  const dashboard = await page.goto(base, { waitUntil: 'networkidle' });
  assert.equal(dashboard.headers()['cross-origin-embedder-policy'], 'require-corp');
  await page.evaluate(() => localStorage.setItem('fwt.favorites.v1', JSON.stringify(['embed-arcade', 'multiplayer-games'])));
  // Let the first install finish before navigating under service worker control.
  await page.waitForFunction(async () => Boolean((await navigator.serviceWorker.ready).active));
  await page.reload();
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
  await page.getByRole('searchbox').fill('games');
  const card = page.locator('.tool-card').filter({ hasText: 'Local games, multiplayer, and the web game collection' });
  await card.waitFor();
  assert.equal(await page.locator('.tool-card').count(), 1);
  assert.equal(await page.getByRole('button', { name: 'Remove from favorites', exact: true }).count(), 1);
  const [arcade] = await Promise.all([page.waitForNavigation(), card.click()]);
  assert.equal(new URL(page.url()).pathname, url.pathname);
  assert.equal(arcade.headers()['cross-origin-embedder-policy'], 'unsafe-none');
  assert.match(arcade.headers()['content-security-policy'], /frame-src https:\/\/lifesim\.com\/embed\/ https:\/\/itch\.io\/embed-upload\/ https:\/\/itch\.io\/embed\//);
  assert.doesNotMatch(dashboard.headers()['content-security-policy'], /itch\.io/);
  assert.equal(await page.evaluate(() => crossOriginIsolated), false);

  const menu = page.getByRole('navigation', { name: 'Mini Games' });
  assert.equal(await menu.getByRole('button', { name: 'Local Games' }).getAttribute('aria-current'), 'page');
  const documentId = await page.evaluate(() => window.gameDocumentId);
  await menu.getByRole('button', { name: 'Web Games', exact: true }).click();
  assert.equal(page.url(), url.href);
  assert.equal(await page.evaluate(() => window.gameDocumentId), documentId);
  await page.getByText('252 results').waitFor();
  await page.getByRole('button', { name: 'Show more games' }).click();
  assert.equal(await page.getByRole('button', { name: /^Favorite · / }).count(), 60);

  const filters = page.getByRole('group', { name: 'Filter by category' });
  assert.deepEqual(await filters.getByRole('button').allTextContents(), [
    'All', 'Puzzles & Strategy', 'Action & Sports', 'Multiplayer, Party & Quizzes', 'Casual & Simulation',
  ]);
  await filters.getByRole('button', { name: 'Multiplayer, Party & Quizzes', exact: true }).click();
  await page.getByRole('button', { name: 'Favorite · C.A.T: Chaos As Team', exact: true }).waitFor();
  assert.equal(await page.getByRole('button', { name: 'Favorite · The True Waves', exact: true }).count(), 0);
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
  const frame = page.locator('iframe');
  assert.equal(await context.pages().length, 1);
  assert.equal(page.url(), url.href);
  assert.equal(await page.getByRole('link', { name: 'Open in a new tab' }).count(), 0);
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
  const reloadRequest = page.waitForRequest('https://lifesim.com/embed/typing-test');
  await page.getByRole('button', { name: 'Reload embed' }).click();
  await reloadRequest;
  assert.equal(page.url(), url.href);

  await page.getByRole('button', { name: 'Back to collection' }).click();
  assert.equal(await search.inputValue(), 'kecepatan mengetik');
  assert.equal(await page.locator('iframe').count(), 0);
  const putuGames = [
    ['the-true-waves', 'The True Waves', 'https://putuw.itch.io/the-true-waves', 'embed-upload/17265479?color=000000'],
    ['the-clicking-coop', 'The Clicking Coop', 'https://putuw.itch.io/the-clicking-coop', 'embed-upload/14766531'],
    ['tales-of-the-dying-forest', 'Tales of The Dying Forest', 'https://putuw.itch.io/tales-of-the-dying-forest', 'embed-upload/8665602'],
    ['escaperun', 'EscapeRun!', 'https://putuw.itch.io/escaperun', 'embed-upload/8618483'],
    ['amelya', 'Perjuangan Mbak Amel', 'https://putuw.itch.io/amelya', 'embed/1194768', 'Windows'],
    ['lakon', 'Lakon: Echoes of Past Heroes', 'https://kelir-games.itch.io/lakon', 'embed/3440155', 'Windows'],
    ['pawker', 'Pawker', 'https://pixelotstudio.itch.io/pawker', 'embed-upload/15579490'],
    ['chaos-as-team', 'C.A.T: Chaos As Team', 'https://pixelotstudio.itch.io/chaos-as-team', 'embed-upload/14558305?color=16141c'],
    ['at-what-cost', 'At What Cost?', 'https://pixelotstudio.itch.io/at-what-cost', 'embed-upload/14217002'],
    ['dissonance', 'Dissonance', 'https://stillco.itch.io/dissonance', 'embed/2755754', 'Android'],
  ];
  await search.fill('Putu Cruxx');
  await page.getByText('10 results').waitFor();
  for (const [id, title, source, embed, platform] of putuGames) {
    const requestCount = requests.length;
    const card = page.locator('[data-arcade-game="' + id + '"]');
    const threaded = threadedGames.has(id);
    if (threaded) {
      const [response] = await Promise.all([page.waitForNavigation(), card.click()]);
      assert.equal(response.headers()['cross-origin-embedder-policy'], 'require-corp');
      assert.match(response.headers()['permissions-policy'], /cross-origin-isolated=\(self "https:\/\/itch\.io" "https:\/\/html\.itch\.zone"\)/);
      assert.doesNotMatch(response.headers()['content-security-policy'], /lifesim\.com/);
    } else {
      await card.click();
    }
    await page.getByRole('heading', { name: title, exact: true }).waitFor();
    assert.equal(await frame.count(), 1);
    assert.equal(page.url(), url.href + (threaded ? '?godot=' + id : ''));
    assert.equal(await page.getByRole('link', { name: 'I Putu Wedana Kartikaputra (Cruxx)', exact: true }).getAttribute('href'), 'https://putuw.itch.io/');
    assert.ok(await page.getByRole('link').evaluateAll((links, url) => links.some(link => link.href === url), source));
    if (id === 'chaos-as-team') await page.getByText(/Bimo Sandya Prima Sakti, Habeu, Wisnu Yudhosantoso/).waitFor();

    if (platform) {
      await page.getByText('Download from itch.io for ' + platform + '.', { exact: true }).waitFor();
      await frame.contentFrame().getByRole('heading', { name: 'itch.io download widget fixture' }).waitFor();
      assert.equal(await frame.getAttribute('sandbox'), 'allow-popups allow-popups-to-escape-sandbox');
      assert.equal(await fullscreen.count(), 0);
    } else if (threaded) {
      assert.equal(await frame.getAttribute('allow'), 'fullscreen; cross-origin-isolated');
      const game = frame.contentFrame().frameLocator('iframe').getByRole('heading', { name: 'Threaded game fixture' });
      await game.waitFor();
      assert.deepEqual(await game.evaluate(() => [crossOriginIsolated, typeof SharedArrayBuffer]), [true, 'function']);
    } else {
      await frame.contentFrame().getByRole('heading', { name: 'itch.io embed fixture' }).waitFor();
      assert.equal(await frame.getAttribute('sandbox'), 'allow-scripts allow-same-origin');
    }
    assert.equal(requests.at(-1), 'https://itch.io/' + embed);
    assert.equal(requests.length, requestCount + 1);
    await page.getByRole('button', { name: 'Back to collection' }).click();
    if (threaded) {
      await search.fill('Putu Cruxx');
      assert.equal(await page.evaluate(() => crossOriginIsolated), false);
    }
  }
  await page.evaluate(() => localStorage.setItem('fwt_embed_game_favorites', JSON.stringify(['the-waves'])));
  await page.reload();
  await page.getByRole('heading', { name: 'Favorites', exact: true }).waitFor();
  assert.equal(await page.getByRole('button', { name: 'Favorite · The True Waves', exact: true }).getAttribute('aria-pressed'), 'true');
  assert.equal(await page.locator('[data-arcade-game="the-waves"]').count(), 0);

  await search.fill('Dissonance');
  await page.getByText('1 result', { exact: true }).waitFor();
  assert.equal(await page.getByRole('button', { name: 'Pick a random game' }).isDisabled(), true);

  await page.getByRole('button', { name: 'Ganti ke Bahasa Indonesia' }).click();
  await page.getByRole('heading', { name: 'Koleksi Game Web', exact: true }).waitFor();
  await page.getByRole('searchbox', { name: 'Cari game' }).fill('length of typed sentence no result');
  await page.getByText('0 hasil').waitFor();
  assert.equal(await page.getByRole('button', { name: 'Pilih game acak' }).isDisabled(), true);

  const webDocumentId = await page.evaluate(() => window.gameDocumentId);
  await menu.getByRole('button', { name: 'Multiplayer', exact: true }).click();
  await page.getByRole('heading', { name: 'Mini Games Multiplayer', exact: true }).waitFor();
  assert.equal(await page.evaluate(() => window.gameDocumentId), webDocumentId);
  await menu.getByRole('button', { name: 'Game Lokal' }).click();
  assert.equal(await page.evaluate(() => window.gameDocumentId), webDocumentId);
  await page.getByRole('button', { name: 'Kembali ke Kategori', exact: true }).click();
  await page.getByRole('searchbox').waitFor();
  await page.waitForFunction(() => crossOriginIsolated);
  assert.equal(new URL(page.url()).pathname, '/');
  assert.deepEqual(pageErrors, []);
  console.log('Web Arcade catalog, mobile navigation, bilingual search, favorites, consent, iframe, fullscreen and isolated route passed.');
} finally {
  await browser.close();
}
