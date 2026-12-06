import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright';

const browser = await chromium.launch({
  headless: true,
  ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH } : {}),
  args: ['--no-sandbox'],
});

async function downloadResult(page, actionName, outputName, diagnostics) {
  await page.getByRole('button', { name: actionName }).click();
  const link = page.getByRole('link', { name: new RegExp(`^Unduh ${outputName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`) });
  try {
    await link.waitFor({ state: 'visible', timeout: 45_000 });
  } catch (error) {
    console.error('Media tool state:', await page.locator('body').innerText());
    console.error('Media console/request errors:', JSON.stringify(diagnostics));
    throw error;
  }
  const promise = page.waitForEvent('download');
  await link.click();
  const download = await promise;
  return readFile(await download.path());
}

try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const pageErrors = [];
  const consoleErrors = [];
  const failedRequests = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));
  page.on('console', (message) => { if (message.type() === 'error') consoleErrors.push(message.text()); });
  page.on('requestfailed', (request) => failedRequests.push(`${request.url()} · ${request.failure()?.errorText}`));
  await page.goto(process.env.SMOKE_URL ?? 'http://127.0.0.1:10000/', { waitUntil: 'networkidle' });
  await page.getByPlaceholder('Mau ngapain? Cari alat di sini...').fill('Kompres audio atau video');
  await page.getByRole('button').filter({ hasText: 'Kompres audio atau video' }).first().click();
  const input = page.locator('input[type="file"]').first();
  await page.getByLabel('Aksi').selectOption('audio');
  await input.setInputFiles({ name: 'sample-audio.webm', mimeType: 'audio/webm', buffer: await readFile('test-fixtures/sample-audio.webm') });
  const mp3 = await downloadResult(page, 'Ekstrak MP3', 'sample-audio_audio.mp3', { consoleErrors, failedRequests });
  assert.ok(mp3.length > 100, 'audio export has content');
  assert.ok(mp3.subarray(0, 3).toString('ascii') === 'ID3' || (mp3[0] === 0xff && (mp3[1] & 0xe0) === 0xe0), 'audio export has an MP3 header');

  await page.getByLabel('Aksi').selectOption('trim');
  await page.locator('input[inputmode="decimal"]').nth(0).fill('0');
  await page.locator('input[inputmode="decimal"]').nth(1).fill('0.5');
  await input.setInputFiles({ name: 'sample-video.webm', mimeType: 'video/webm', buffer: await readFile('test-fixtures/sample-video.webm') });
  const mp4 = await downloadResult(page, 'Potong video', 'sample-video_trim.mp4', { consoleErrors, failedRequests });
  assert.ok(mp4.length > 100, 'trimmed video export has content');
  assert.equal(mp4.subarray(4, 8).toString('ascii'), 'ftyp', 'video export uses an MP4 container');
  assert.deepEqual(pageErrors, [], `page errors: ${pageErrors.join('; ')}`);
  console.log('Media tool production smoke passed: WebM audio exported as MP3 and a WebM video trim exported as MP4.');
} finally {
  await browser.close();
}
