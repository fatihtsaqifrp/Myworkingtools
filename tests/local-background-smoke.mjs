// Opt-in browser test against the production build. Downloads the actual ONNX model.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH });
try {
  const offline = process.env.TEST_OFFLINE === '1';
  const page = await browser.newPage({ serviceWorkers: offline ? 'allow' : 'block' });
  const requests = [];
  page.on('requestfailed', request => {
    if (request.url().includes('/assets/')) console.log('Asset unavailable', new URL(request.url()).pathname);
  });
  page.on('request', request => {
    if (request.method() === 'POST' || request.url().includes('/api/withoutbg/')) requests.push(request.url());
  });
  if (process.env.FORCE_WASM === '1') {
    await page.route('**/assets/background-removal.worker-*.js', async route => {
      const response = await route.fetch();
      const body = 'Object.defineProperty(navigator, "gpu", {value: undefined});' + await response.text();
      await route.fulfill({ response, body });
    });
  }
  await page.goto(process.env.SMOKE_URL ?? 'http://127.0.0.1:10000/');
  if (offline) {
    await page.waitForFunction(async () => !!(await navigator.serviceWorker.getRegistration())?.active);
    await page.reload();
  }
  await page.fill('#directory-query', 'Hapus latar foto');
  await page.getByText('Hapus latar foto', { exact: true }).first().click();
  await page.locator('input[type=file]').first().setInputFiles('public/icon-maskable.png');
  await page.getByText('Hapus latar gratis', { exact: true }).click();
  const result = page.locator('a[download$="_no_bg.png"]').first();
  const error = page.getByText('Perlu perhatian', { exact: true });
  await result.or(error).first().waitFor({ timeout: 180_000 });
  assert.equal(await error.count(), 0, (await page.locator('main').innerText()).slice(-500));
  const pixels = await result.evaluate(async link => {
    const bitmap = await createImageBitmap(await (await fetch(link.href)).blob());
    const context = new OffscreenCanvas(bitmap.width, bitmap.height).getContext('2d');
    context.drawImage(bitmap, 0, 0);
    const { data } = context.getImageData(0, 0, bitmap.width, bitmap.height);
    let clear = 0, solid = 0;
    for (let i = 3; i < data.length; i += 4) {
      if (data[i] === 0) clear++;
      if (data[i] >= 240) solid++;
    }
    return { width: bitmap.width, height: bitmap.height, clear, solid };
  });
  assert.deepEqual(requests, []);
  assert.equal(pixels.width, 512);
  assert.equal(pixels.height, 512);
  assert.ok(pixels.clear > 1000 && pixels.solid > 500);
  console.log('Local PNG passed', pixels);
  if (offline) {
    await page.context().setOffline(true);
    await page.reload({waitUntil: 'domcontentloaded'});
    await page.fill('#directory-query', 'Hapus latar foto');
    await page.locator('#open-background-remover').click();
    await page.locator('input[type=file]').first().setInputFiles('public/icon-maskable.png');
    await page.getByText('Hapus latar gratis', { exact: true }).click();
    await result.or(error).first().waitFor({ timeout: 120_000 });
    assert.equal(await result.count() > 0, true, (await page.locator('main').innerText()).slice(-500));
    assert.deepEqual(requests, []);
    console.log('Offline reload and PNG passed');
  }
} finally {
  await browser.close();
}
