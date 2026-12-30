import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright';

const base = process.env.SMOKE_URL ?? 'http://127.0.0.1:10000/';
const url = new URL('/?videoRoom', base).href;
const browser = await chromium.launch({
  args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--enable-unsafe-swiftshader'],
});
const errors = [];

async function newParticipant(viewport) {
  const context = await browser.newContext({ viewport, acceptDownloads: true, permissions: ['camera', 'microphone'] });
  const page = await context.newPage();
  page.setDefaultTimeout(20_000);
  page.on('pageerror', (error) => errors.push(error.message));
  await page.addInitScript(() => {
    Object.defineProperty(navigator.mediaDevices, 'getDisplayMedia', {
      value: async () => {
        const canvas = document.createElement('canvas');
        canvas.width = 640;
        canvas.height = 360;
        const drawing = canvas.getContext('2d');
        let step = 0;
        const draw = () => {
          drawing.fillStyle = '#23464f';
          drawing.fillRect(0, 0, 640, 360);
          drawing.fillStyle = '#d4e3c1';
          drawing.fillRect((step++ % 20) * 16, 120, 100, 90);
        };
        draw();
        const stream = canvas.captureStream(15);
        const interval = setInterval(() => {
          if (stream.getVideoTracks()[0].readyState === 'ended') clearInterval(interval);
          else draw();
        }, 65);
        return stream;
      },
    });
  });
  return page;
}

const button = (page, name) => page.getByRole('button', { name, exact: true });
const screen = (page) => page.locator('video[data-recording-source="screen"]');
async function eventually(check, message, timeout = 15_000, interval = 100) {
  const deadline = performance.now() + timeout;
  while (performance.now() < deadline) {
    if (await check()) return;
    await new Promise((resolve) => setTimeout(resolve, interval));
  }
  throw new Error(message);
}
const playable = (locator) => eventually(async () => await locator.count() &&
  await locator.first().evaluate((video) => video.videoWidth > 0), 'Video tidak memuat frame.');

try {
  const host = await newParticipant({ width: 1440, height: 900 });
  const guest = await newParticipant({ width: 390, height: 844 });
  const observer = await newParticipant({ width: 1024, height: 768 });
  await host.goto(url);
  await host.getByLabel('Nama tampilan').fill('Presenter Sintetis');
  await host.getByRole('checkbox', { name: 'Kamera', exact: true }).check();
  await playable(host.locator('.video-room__preview video'));
  await host.getByRole('checkbox', { name: 'Mikrofon saat masuk' }).check();
  await button(host, 'Buat ruang').click();
  await button(host, 'Salin undangan').waitFor();
  assert.match(new URL(host.url()).hash, /^#room=[A-Za-z0-9_-]{32}$/);

  await guest.goto(host.url());
  await guest.getByLabel('Nama tampilan').fill('Tamu Sintetis');
  await button(guest, 'Bergabung').click();
  await eventually(async () => await guest.locator('.video-room__tile').count() === 2, 'Tamu tidak melihat dua peserta.');
  await eventually(async () => await host.locator('.video-room__tile').count() === 2, 'Presenter tidak melihat dua peserta.');
  await playable(guest.locator('video[data-recording-source="camera"]'));
  assert.ok(await guest.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
  await button(guest, 'Mikrofon').click();
  await eventually(() => host.locator('audio').count(), 'Audio tamu tidak diterima.');

  await observer.goto(host.url());
  await observer.getByLabel('Nama tampilan').fill('Pengamat Sintetis');
  await button(observer, 'Bergabung').click();
  await eventually(async () => await host.locator('.video-room__tile').count() === 3, 'Peserta ketiga tidak masuk.');
  await playable(observer.locator('video[data-recording-source="camera"]'));
  await button(observer, 'Keluar').click();
  await eventually(async () => await host.locator('.video-room__tile').count() === 2, 'Peserta ketiga belum keluar.');

  await button(host, 'Blur latar').click();
  await eventually(async () => await button(host, 'Blur latar').getAttribute('aria-pressed') === 'true', 'Blur tidak aktif.');
  await button(host, 'Blur latar').click();

  await button(host, 'Bagikan layar').click();
  await playable(screen(guest));
  await button(host, 'Pointer').click();
  const box = await screen(host).boundingBox();
  assert.ok(box);
  const pointerStart = performance.now();
  await host.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await eventually(() => guest.locator('.video-room__pointer').isVisible(), 'Pointer tidak diterima.', 5000, 15);
  const pointerLatency = Math.round(performance.now() - pointerStart);
  await eventually(async () => !await guest.locator('.video-room__pointer').isVisible(), 'Pointer tidak menghilang.');

  await button(host, 'Rekam lokal').click();
  const notification = guest.getByRole('status').filter({ hasText: 'Merekam lokal' });
  await eventually(() => notification.isVisible(), 'Indikator rekaman tidak diterima.');
  await playable(screen(host));
  await new Promise((resolve) => setTimeout(resolve, 1200));
  await button(host, 'Stop rekam').click();
  await eventually(async () => !await notification.isVisible(), 'Indikator rekaman tidak hilang.');
  const [download] = await Promise.all([host.waitForEvent('download'), button(host, 'Unduh rekaman').click()]);
  const bytes = await readFile(await download.path());
  assert.ok(bytes.length > 1000);
  const fileInfo = await host.evaluate(async ({ data, mp4 }) => {
    const video = document.createElement('video');
    video.muted = true;
    const src = URL.createObjectURL(new Blob([new Uint8Array(data)], { type: mp4 ? 'video/mp4' : 'video/webm' }));
    try {
      const loaded = new Promise((resolve, reject) => {
        video.onloadedmetadata = resolve;
        video.onerror = () => reject(new Error('Rekaman tidak dapat dibuka.'));
      });
      video.src = src;
      await loaded;
      await video.play();
      const tracks = video.captureStream().getAudioTracks().length;
      video.pause();
      return { width: video.videoWidth, height: video.videoHeight, audioTracks: tracks };
    } finally { URL.revokeObjectURL(src); }
  }, { data: Array.from(bytes), mp4: download.suggestedFilename().endsWith('.mp4') });
  assert.deepEqual(fileInfo, { width: 1280, height: 720, audioTracks: 1 });

  await button(host, 'Stop berbagi').click();
  await eventually(async () => !await screen(guest).count(), 'Layar bersama masih ditampilkan.');
  const rtt = await host.locator('[aria-label="Kualitas koneksi"]').innerText();
  if (process.env.SMOKE_SCREENSHOT_DIR) {
    await host.screenshot({ path: process.env.SMOKE_SCREENSHOT_DIR + '/video-room-desktop.png' });
    await guest.screenshot({ path: process.env.SMOKE_SCREENSHOT_DIR + '/video-room-mobile.png' });
  }
  await button(guest, 'Keluar').click();
  await eventually(async () => await host.locator('.video-room__tile').count() === 1, 'Tamu masih tampil setelah keluar.');
  await button(host, 'Keluar').click();
  assert.deepEqual(errors, []);
  console.log(`Video room smoke passed. ${rtt}. Pointer observation including browser automation: ${pointerLatency} ms.`);
} catch (error) {
  for (const context of browser.contexts()) {
    for (const page of context.pages()) {
      const alert = await page.getByRole('alert').allTextContents();
      console.error({ alert, tiles: await page.locator('.video-room__tile').count(), room: await page.locator('.video-room__header').innerText().catch(() => '') });
      if (process.env.SMOKE_SCREENSHOT_DIR) {
        const width = page.viewportSize()?.width ?? 0;
        await page.screenshot({ path: process.env.SMOKE_SCREENSHOT_DIR + '/video-room-failed-' + width + '.png' }).catch(() => {});
      }
    }
  }
  throw error;
} finally {
  await browser.close();
}
