import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const themes = ['newyear', 'christmas', 'mothers-day', 'islamic', 'ramadan', 'imlek',
  'nyepi', 'eid', 'christian', 'labour', 'buddhist', 'national'];
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH });
try {
  for (const theme of themes) {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    // An older CDN response only contained the original icon, without symbol IDs.
    await page.route('**/favicon.svg', route => route.fulfill({
      contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg"><circle r="5"/></svg>',
    }));
    await page.route('**/api/theme', route => route.fulfill({ json: { theme } }));
    await page.routeWebSocket('**/ws/theme', () => {});
    await page.goto(process.env.SMOKE_URL ?? 'http://127.0.0.1:5173/');
    await page.locator('.dashboard-hero-' + theme).waitFor();
    const logos = page.locator('.brand-symbol');
    assert.equal(await logos.count(), 2, theme);
    assert.equal(await page.locator('.brand-charm').count(), 2, theme);
    const star = page.locator('.wordmark .brand-spark');
    assert.ok(await logos.evaluateAll(nodes => nodes.every(logo =>
      logo.children.length === 4 && [...logo.children].every(part => part.getBBox().width > 0)
    )), theme);
    const light = await logos.first().evaluate(el => getComputedStyle(el).fill);
    const trim = theme === 'christmas' ? '.snow-trim' : '.card-trim';
    assert.equal(await page.locator('.category-tile ' + trim).count(), 10, theme);
    const winter = theme === 'christmas' || theme === 'newyear';
    assert.equal(await page.locator('.festival-corner:visible').count(), 2, theme);
    assert.ok(await page.locator('.festival-garland').isVisible(), theme);
    if (winter) {
      const decoration = theme === 'christmas' ? '.baubles svg' : '.balloons svg';
      assert.ok(await page.locator(decoration).first().isVisible(), theme);
      assert.notEqual(await page.locator(decoration).first().evaluate(el => getComputedStyle(el).animationName), 'none');
    }
    const titleParts = page.locator('.dashboard-hero .hero-word, .dashboard-hero .hero-flourish path');
    assert.ok(await titleParts.count() >= 3, theme);
    assert.ok(await titleParts.evaluateAll(parts => parts.every(part =>
      getComputedStyle(part).animationIterationCount === 'infinite')), theme);
    const pause = page.locator('.seasonal-backdrop-playback');
    await pause.click();
    assert.equal(await pause.getAttribute('aria-pressed'), 'true');
    assert.ok(await titleParts.evaluateAll(parts => parts.every(part =>
      getComputedStyle(part).animationPlayState === 'paused')), theme);
    assert.equal(await star.evaluate(el => getComputedStyle(el).animationPlayState), 'paused', theme);
    assert.ok(await page.locator('.festival-pair svg').evaluateAll(
      nodes => nodes.every(node => getComputedStyle(node).animationPlayState === 'paused')), theme);
    const sparks = page.locator('.dashboard-hero .sparks');
    if (theme === 'newyear') {
      assert.equal(await sparks.count(), 3);
      assert.ok(await sparks.evaluateAll(nodes => nodes.every(n => getComputedStyle(n).animationPlayState === 'paused')));
    }
    await pause.click();
    if (theme === 'newyear') {
      await page.waitForFunction(() => [...document.querySelectorAll('.dashboard-hero .sparks')].some(
        node => getComputedStyle(node).animationPlayState === 'running' && Number(getComputedStyle(node).opacity) > .6));
    }
    await page.emulateMedia({ reducedMotion: 'reduce' });
    assert.equal(await star.evaluate(el => getComputedStyle(el).animationName), 'none', theme);
    assert.ok(await titleParts.evaluateAll(parts => parts.every(part =>
      getComputedStyle(part).animationName === 'none')), theme);
    if (theme === 'newyear') assert.ok(await sparks.evaluateAll(nodes => nodes.every(n => getComputedStyle(n).animationName === 'none')));
    for (const width of [1440, 768, 390, 320]) {
      await page.setViewportSize({ width, height: 820 });
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width, theme);
      if (winter) assert.equal(await page.locator('.winter-horizon').isVisible(), width <= 1120);
    }
    const markers = page.locator('.festival-float:visible');
    assert.equal(await markers.count(), 2, theme);
    assert.equal(await markers.first().evaluate(node => getComputedStyle(node).animationName), 'none');
    await page.locator('.theme-toggle').click();
    assert.notEqual(await logos.first().evaluate(el => getComputedStyle(el).fill), light, theme);
    await page.locator('#category-PDF').click();
    const cards = page.locator('.tool-card');
    assert.ok(await cards.count() > 0);
    assert.equal(await page.locator('.tool-card ' + trim).count(), await cards.count(), theme);
    await page.locator('#open-merge + button').click();
    assert.equal(await page.locator('#open-merge + button').getAttribute('aria-pressed'), 'true');
    await page.locator('#directory-back').click();
    if (theme === 'newyear') {
      await page.locator('[aria-controls="directory-settings"]').click();
      const preview = page.locator('.theme-preview select');
      for (const id of [...themes, 'default', '']) {
        await preview.selectOption(id);
        assert.equal(await page.locator('.app-shell').getAttribute('data-theme'), id || theme);
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 320, id);
      }
    }
    assert.deepEqual(errors, [], theme);
    await page.close();
    console.log(theme, 'passed');
  }
} finally {
  await browser.close();
}
