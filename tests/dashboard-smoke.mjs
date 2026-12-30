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
  const note = page.locator('.directory-quote blockquote');
  const firstQuote = await note.innerText();
  await page.getByRole('button', { name: 'Acak lagi', exact: true }).click();
  assert.notEqual(await note.innerText(), firstQuote);
  await page.getByRole('button', { name: 'Lisensi MIT' }).click();
  await page.getByRole('dialog').waitFor();
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Ke atas', exact: true }).click();
  await page.waitForFunction(() => scrollY === 0 && document.activeElement.closest('.seasonal-navbar'));
  const cards = page.locator('.tool-card');
  const folders = page.locator('.category-tile');
  const back = page.locator('#directory-back');
  const groups = await folders.evaluateAll(nodes => nodes.map(node => node.dataset.group));
  assert.deepEqual(groups, ['Gambar', 'PDF', 'Dokumen', 'Office Suite', 'Media',
    'Lainnya', 'Engineering', 'Kesehatan', 'Keuangan', 'Pendidikan']);
  assert.equal(await cards.count(), 0);
  assert.equal(await page.locator('#directory-settings').count(), 0);
  const ids = [];
  for (const group of groups) {
    const folder = page.locator(`.category-tile[data-group="${group}"]`);
    const total = parseInt(await folder.locator('span').innerText(), 10);
    await folder.click();
    assert.ok(total > 0);
    assert.equal(await cards.count(), total);
    assert.equal(await page.locator(`.tool-list [data-group="${group}"]`).count(), total);
    ids.push(...await cards.evaluateAll(nodes => nodes.map(node => node.id)));
    await back.click();
    await page.waitForFunction(name => document.activeElement?.dataset.group === name, group);
  }
  assert.equal(new Set(ids).size, ids.length);
  assert.ok((await page.locator('.browse-all').innerText()).includes(String(ids.length)));
  await page.locator('.browse-all').click();
  assert.deepEqual(await page.locator('.tool-section h3').allTextContents(), groups);
  assert.deepEqual(await cards.evaluateAll(nodes => nodes.map(node => node.id)), ids);
  await back.click();
  await page.locator('#category-PDF').click();
  await page.locator('#open-merge').click();
  await page.locator('.upload-zone').waitFor();
  await page.getByRole('button', { name: 'Kembali ke PDF', exact: true }).click();
  assert.equal(await cards.count(), await page.locator('[data-group="PDF"]').count());
  await page.locator('#open-merge + button').click();
  await page.getByRole('button', { name: 'Switch to English' }).click();
  const settings = page.getByRole('button', { name: 'Display settings' });
  await settings.click();
  const profession = page.locator('#directory-profession');
  await profession.selectOption('finance-sme');
  for (const width of [1280, 815, 390, 320]) {
    await page.setViewportSize({ width, height: 800 });
    const controls = await page.locator('#directory-settings :is(.view-switch, select)').evaluateAll(nodes =>
      nodes.map(el => el.getBoundingClientRect().toJSON()));
    assert.equal(controls.length, 3);
    for (const rect of controls) {
      assert.equal(rect.height, controls[0].height);
      if (width > 800) assert.equal(rect.y, controls[0].y);
      else assert.equal(rect.width, controls[0].width);
      assert.ok(rect.left >= 0 && rect.right <= width);
    }
  }
  await page.getByRole('button', { name: 'Clear selection' }).click();
  assert.equal(await profession.inputValue(), '');
  await page.setViewportSize({width: 1280, height: 800});
  await page.getByRole('button', { name: 'List', exact: true }).click();
  await settings.click();
  const search = page.getByRole('searchbox');
  await search.fill('PDF gabung');
  assert.ok(await page.locator('#open-merge').isVisible());
  await search.fill('Gabungkan PDF');
  await page.keyboard.press('Control+k');
  await page.getByRole('dialog').getByRole('combobox').fill('calculator');
  await page.keyboard.press('Escape');
  assert.equal(await search.inputValue(), 'Gabungkan PDF');
  assert.equal(await search.evaluate(el => document.activeElement === el), true);
  await page.locator('#open-merge').click();
  await page.locator('.upload-zone').waitFor();
  await page.getByRole('button', { name: 'Back to Search results', exact: true }).click();
  assert.equal(await search.inputValue(), 'Gabungkan PDF');
  assert.equal(await page.locator('#open-merge').evaluate(el => document.activeElement === el), true);
  await page.locator('.theme-toggle').click();
  await page.setViewportSize({ width: 320, height: 720 });
  await back.click();
  for (const value of ['favorites', 'recent']) {
    await page.locator(`#category-${value}`).click();
    assert.equal(await cards.count(), 1);
    assert.equal(await cards.first().getAttribute('id'), 'open-merge');
    await back.click();
  }
  assert.equal(await folders.count(), groups.length);
  await settings.click();
  await page.getByRole('button', { name: 'Grid', exact: true }).click();
  await settings.click();
  await page.locator('#category-Keuangan').click();
  await page.locator('#open-finance-personal').click();
  await page.locator('.tool-content > *').first().waitFor();
  assert.equal(await page.locator('.nav-actions button').count(), 2);
  const returnButton = page.getByRole('button', { name: 'Back to Finance', exact: true });
  for (const width of [1950, 375, 320]) {
    await page.setViewportSize({ width, height: 720 });
    const panel = await page.locator('.tool-content > *').first().boundingBox();
    const button = await returnButton.boundingBox();
    assert.ok(Math.abs(button.x - panel.x) < 1, `Back button misaligned at ${width}px`);
    assert.ok(button.height >= 44);
    const gap = panel.y - button.y - button.height;
    assert.ok(gap >= 0 && gap <= 16);
  }
  await returnButton.press('Enter');
  await page.locator('#open-finance-personal').waitFor();
  await back.click();
  await page.addStyleTag({ content: 'html {font-size: 32px !important}' });
  assert.ok(await page.evaluate(() => document.body.scrollWidth <= innerWidth));
  await search.fill('zzzzzz-empty');
  assert.equal(await cards.count(), 0);
  const wave = page.locator('.buddy-wave');
  assert.equal(await wave.evaluate(el => el.getAnimations().length), 0);
  assert.equal(await page.locator('.folder-buddy').getAttribute('data-empty'), 'true');
  await search.fill('PDF');
  assert.ok(await cards.count() > 6);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.waitForFunction(() => document.querySelector('.buddy-wave').getAnimations().some(a => a.playState === 'running'));
  const titleWord = page.locator('.directory-banner .hero-word').first();
  assert.equal(await titleWord.evaluate(el => getComputedStyle(el).animationPlayState), 'paused');
  const playback = page.locator('.seasonal-backdrop-playback');
  await playback.click();
  assert.equal(await wave.evaluate(el => getComputedStyle(el).animationPlayState), 'paused');
  await playback.click();
  assert.equal(await wave.evaluate(el => getComputedStyle(el).animationPlayState), 'running');
  await page.waitForFunction(() => getComputedStyle(document.querySelector('.lens-eye')).opacity === '1');
  await search.fill('');
  await search.blur();
  assert.equal(await titleWord.evaluate(el => getComputedStyle(el).animationPlayState), 'running');
  await page.waitForFunction(() => getComputedStyle(document.querySelector('.lens-eye')).opacity === '0');

  await page.setViewportSize({ width: 1280, height: 800 });
  const palette = page.getByRole('dialog').getByRole('combobox');
  for (const query of ['PDF ke gambar', 'image-to-pdf', 'calculator', 'itenerari', 'buat spreadsheet']) {
    await search.fill(query);
    const rankedCards = await cards.evaluateAll(nodes => nodes.slice(0, 12).map(node => node.id.slice(5)));
    assert.ok(rankedCards.length, query);
    await page.getByRole('button', { name: 'Quick search' }).click();
    assert.deepEqual(await page.getByRole('option').evaluateAll(nodes => nodes.map(node => node.id.slice(8))), rankedCards, query);
    await page.keyboard.press('ArrowDown');
    assert.equal(await palette.evaluate(element => document.activeElement === element), true);
    await page.keyboard.press('Tab');
    await page.waitForFunction(() => document.activeElement.getAttribute('aria-label') === 'Close search');
    await page.keyboard.press('Shift+Tab');
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => document.activeElement.getAttribute('aria-label') === 'Quick search');
  }
  for (const [query, id, tab] of [
    ['impor csv perusahaan', 'finance-business', 'Impor CSV'],
    ['personal pdf report', 'finance-personal', 'Laporan PDF'],
    ['buat spreadsheet', 'office-suite', 'Sheets'],
    ['create presentation', 'office-suite', 'Slides'],
    ['kalkulator dosis', 'clinical-calculator', 'Dosis obat'],
    ['due date calculator', 'clinical-calculator', 'Kehamilan & HPL'],
  ]) {
    await search.fill(query);
    assert.equal(await cards.first().getAttribute('id'), `open-${id}`);
    if (query === 'create presentation') {
      await page.getByRole('button', { name: 'Quick search' }).click();
      await palette.press('Enter');
    } else {
      await cards.first().press('Enter');
    }
    const selectedTab = page.getByRole('button', { name: tab, exact: true });
    await selectedTab.waitFor();
    assert.equal(await selectedTab.getAttribute('aria-current'), 'page');
    await page.waitForFunction(name => document.activeElement.textContent.trim() === name, tab);
    await page.locator('.tool-back').click();
  }
  assert.deepEqual(errors, []);
  console.log('Dashboard navigation, preferences, keyboard return and narrow layout passed.');
} finally {
  await browser.close();
}
