import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { chromium, devices, webkit } from 'playwright';

const device = process.env.IMAGE_OPTIMIZER_DEVICE;
const profile = device ? devices[device] : undefined;
if (device && !profile) throw new Error(`Unknown Playwright device: ${device}`);
const engine = profile?.defaultBrowserType === 'webkit' ? webkit : chromium;
const browser = await engine.launch({
  headless: true,
  ...(engine === chromium && {
    args: ['--no-sandbox'],
    ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH } : {}),
  }),
});

try {
  const page = await browser.newPage(profile ?? { viewport: { width: 1280, height: 900 } });
  if (process.env.IMAGE_OPTIMIZER_DISABLE_WORKER === '1') {
    await page.addInitScript(() => {
      window.Worker = class {
        constructor() { throw new Error('Worker is unavailable in this test.'); }
      };
    });
  }
  const pageErrors = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));
  await page.goto(process.env.SMOKE_URL ?? 'http://127.0.0.1:5173/', { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: 'Kompres gambar', exact: true }).first().click();

  await page.getByRole('button', { name: 'Coba dengan contoh' }).click();
  await page.getByRole('button', { name: 'Kompres dan unduh gambar' }).click();
  await page.getByRole('status').filter({ hasText: 'Selesai dalam' }).waitFor({ state: 'visible', timeout: 30_000 });
  if (profile?.hasTouch) {
    assert.match(await page.getByRole('status').filter({ hasText: 'Selesai dalam' }).textContent(), /File siap disimpan/);
    assert.equal(await page.getByRole('link', { name: 'Buka gambar untuk disimpan' }).count(), 1);
  }
  const exampleDownload = page.waitForEvent('download');
  await page.getByRole('link', { name: /^Unduh / }).click();
  const exampleFile = await exampleDownload;
  const exampleBytes = await readFile(await exampleFile.path());
  assert.deepEqual([...exampleBytes.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);

  const fixtures = ['sample.png', 'sample.jpg', 'sample.webp'];
  for (let run = 0; run < 2; run += 1) {
    await page.locator('input[type="file"]').first().setInputFiles(await Promise.all(fixtures.map(async (name) => ({
      name,
      mimeType: name.endsWith('.png') ? 'image/png' : name.endsWith('.jpg') ? 'application/octet-stream' : 'image/webp',
      buffer: await readFile(`test-fixtures/${name}`),
    }))));
    if (run === 1) {
      await page.setViewportSize({ width: 360, height: 800 });
      await page.getByRole('button', { name: /aktifkan mode gelap|enable dark mode/i }).click();
    }

    await page.getByRole('button', { name: 'Kompres dan unduh gambar' }).click();
    await page.getByRole('status').filter({ hasText: 'Selesai dalam' }).waitFor({ state: 'visible', timeout: 30_000 });
    const links = page.getByRole('link', { name: /^Unduh / });
    assert.equal(await links.count(), 3);
    for (let index = 0; index < fixtures.length; index += 1) {
      const downloadPromise = page.waitForEvent('download');
      await links.nth(index).click();
      const download = await downloadPromise;
      const bytes = await readFile(await download.path());
      assert.ok(bytes.byteLength > 0, `${fixtures[index]} output is non-empty`);
      if (fixtures[index].endsWith('.png')) assert.deepEqual([...bytes.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
      if (fixtures[index].endsWith('.jpg')) assert.deepEqual([...bytes.subarray(0, 3)], [255, 216, 255]);
      if (fixtures[index].endsWith('.webp')) {
        assert.equal(bytes.toString('ascii', 0, 4), 'RIFF');
        assert.equal(bytes.toString('ascii', 8, 12), 'WEBP');
      }
    }
  }

  assert.deepEqual(pageErrors, [], `page errors: ${pageErrors.join('; ')}`);
  console.log(`Image optimizer smoke passed on ${device ?? 'desktop'} with PNG/JPG/WebP fixtures.`);
} finally {
  await browser.close();
}
