import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright';

const base = process.env.SMOKE_URL ?? 'http://127.0.0.1:10000/';
const url = new URL('/?videoRoom', base).href;
const turnMode = process.env.SMOKE_FORCE_TURN;
const browser = await chromium.launch({
  args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--enable-unsafe-swiftshader'],
});
const errors = [];

async function newParticipant(viewport, mode) {
  const context = await browser.newContext({ viewport, acceptDownloads: true, permissions: ['camera', 'microphone'] });
  const page = await context.newPage();
  page.setDefaultTimeout(20_000);
  page.on('pageerror', (error) => errors.push(error.message));
  await context.addInitScript((iceMode) => {
    if (iceMode === '1' || iceMode === 'tls') {
      function onlyRelay(config) {
        if (iceMode !== 'tls') return { ...config, iceTransportPolicy: 'relay' };
        const iceServers = (config?.iceServers ?? []).flatMap((server) => {
          const urls = [server.urls].flat().filter((url) => url.startsWith('turns:'));
          return urls.length ? [{ ...server, urls }] : [];
        });
        return { ...config, iceTransportPolicy: 'relay', iceServers };
      }
      const BrowserPeerConnection = window.RTCPeerConnection;
      window.RTCPeerConnection = class extends BrowserPeerConnection {
        constructor(configuration) {
          super(onlyRelay(configuration));
        }
        setConfiguration(configuration) {
          super.setConfiguration(onlyRelay(configuration));
        }
      };
    }
    Object.defineProperty(navigator.mediaDevices, 'getDisplayMedia', {
      value: async (options) => {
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
        const audio = options?.audio ? new AudioContext() : null;
        if (audio) {
          const oscillator = audio.createOscillator();
          const gain = audio.createGain();
          const destination = audio.createMediaStreamDestination();
          gain.gain.value = 0.03;
          oscillator.connect(gain).connect(destination);
          oscillator.start();
          await audio.resume();
          for (const track of destination.stream.getAudioTracks()) stream.addTrack(track);
        }
        const interval = setInterval(() => {
          if (stream.getVideoTracks()[0].readyState === 'ended') {
            clearInterval(interval);
            void audio?.close().catch(() => {});
          } else draw();
        }, 65);
        return stream;
      },
    });
  }, mode);
  return page;
}

const button = (page, name) => page.getByRole('button', { name, exact: true });
const screen = (page) => page.locator('video[data-recording-source="screen"]');
async function setMeetingMenu(page, open) {
  const details = page.locator('.video-room__more');
  if ((await details.getAttribute('open') !== null) !== open) await details.locator('summary').click();
}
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

function checkGallery(page, count) {
  return page.locator('.video-room__stage').evaluate((stage, expectedCount) => {
    const bounds = stage.getBoundingClientRect();
    const tiles = [...stage.querySelectorAll('.video-room__tile')].map((tile) => tile.getBoundingClientRect());
    return tiles.length === expectedCount && tiles.every((tile) =>
      tile.width > 0 && Math.abs(tile.width / tile.height - 16 / 9) < .02 &&
      tile.left >= bounds.left - 1 && tile.right <= bounds.right + 1 &&
      tile.top >= bounds.top - 1 && tile.bottom <= bounds.bottom + 1);
  }, count);
}

try {
  const host = await newParticipant({ width: 1440, height: 900 });
  const guest = await newParticipant({ width: 390, height: 844 }, turnMode);
  const observer = await newParticipant({ width: 1024, height: 768 });
  await host.goto(url);
  await host.getByLabel('Nama tampilan').fill('Presenter Sintetis');
  assert.equal(await host.locator('.seasonal-navbar .brand-mark').count(), 1);
  assert.equal(await host.locator('.seasonal-navbar .brand-name strong').innerText(), 'fatihhuddletools');
  assert.equal(await button(host, 'Layar penuh').innerText(), 'Layar penuh');
  const lobbyCamera = button(host, 'Kamera');
  const lobbyMic = button(host, 'Mikrofon saat masuk');
  assert.equal(await lobbyCamera.getAttribute('aria-pressed'), 'false');
  assert.equal(await lobbyMic.getAttribute('aria-pressed'), 'false');
  if (process.env.SMOKE_SCREENSHOT_DIR) {
    await host.screenshot({ path: process.env.SMOKE_SCREENSHOT_DIR + '/video-lobby-desktop.png', animations: 'disabled' });
  }
  await lobbyCamera.click();
  const previewVideo = host.locator('.video-room__preview video');
  await playable(previewVideo);
  const flipPreview = button(host, 'Balik kamera');
  assert.equal(await previewVideo.getAttribute('data-camera-flipped'), null);
  await flipPreview.click();
  assert.equal(await previewVideo.getAttribute('data-camera-flipped'), 'true');
  await flipPreview.click();
  assert.equal(await previewVideo.getAttribute('data-camera-flipped'), null);
  const cameraPicker = host.getByRole('combobox', { name: 'Perangkat kamera' });
  const cameraOptions = cameraPicker.getByRole('option');
  await eventually(async () => await cameraOptions.count() > 1, 'Daftar kamera tidak terisi.');
  await cameraPicker.selectOption({ index: 1 });
  await playable(host.locator('.video-room__preview video'));
  await lobbyCamera.click();
  assert.equal(await host.locator('.video-room__preview video').count(), 0);
  await lobbyCamera.click();
  await playable(host.locator('.video-room__preview video'));
  await lobbyMic.click();
  const micPicker = host.getByRole('combobox', { name: 'Perangkat mikrofon' });
  await eventually(async () => await micPicker.getByRole('option').count() > 1, 'Daftar mikrofon tidak terisi.');
  await micPicker.selectOption({ index: 1 });
  assert.equal(await lobbyMic.getAttribute('aria-pressed'), 'true');
  await button(host, 'Buat ruang').click();
  await button(host, 'Salin undangan').waitFor();
  assert.match(new URL(host.url()).hash, /^#room=[A-Za-z0-9_-]{32}$/);
  await playable(host.locator('video[data-recording-source="camera"]'));
  await host.setViewportSize({ width: 1920, height: 900 });
  await button(host, 'Layar penuh').click();
  await eventually(() => host.evaluate(() => Boolean(document.fullscreenElement)), 'Ruang tunggal belum fullscreen.');
  assert.ok(await checkGallery(host, 1));
  const solo = await host.locator('.video-room__tile').boundingBox();
  assert.ok(solo && solo.width <= 960.5 && Math.abs(solo.x + solo.width / 2 - 960) < 1);
  const soloVideo = host.locator('video[data-recording-source="camera"]');
  assert.equal(await soloVideo.evaluate((video) => getComputedStyle(video).objectFit), 'contain');
  assert.equal(await soloVideo.evaluate((video) => getComputedStyle(video).transform), 'none');
  if (process.env.SMOKE_SCREENSHOT_DIR) {
    await host.screenshot({ path: process.env.SMOKE_SCREENSHOT_DIR + '/meeting-solo-wide.png' });
  }
  await button(host, 'Keluar layar penuh').click();
  await host.setViewportSize({ width: 1440, height: 900 });

  await guest.goto(host.url());
  await guest.getByLabel('Nama tampilan').fill('Tamu Sintetis');
  assert.ok(await guest.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
  if (process.env.SMOKE_SCREENSHOT_DIR) {
    await guest.screenshot({ path: process.env.SMOKE_SCREENSHOT_DIR + '/video-lobby-mobile.png', animations: 'disabled' });
  }
  await button(guest, 'Bergabung').click();
  await eventually(async () => await guest.locator('.video-room__tile').count() === 2, 'Tamu tidak melihat dua peserta.');
  await eventually(async () => await host.locator('.video-room__tile').count() === 2, 'Presenter tidak melihat dua peserta.');
  await playable(guest.locator('video[data-recording-source="camera"]'));
  assert.ok(await checkGallery(guest, 2));
  assert.ok(await checkGallery(host, 2));
  await setMeetingMenu(host, true);
  const flipCamera = button(host, 'Balik kamera');
  const guestCamera = guest.locator('video[data-recording-source="camera"]');
  await flipCamera.click();
  await eventually(async () => await guestCamera.getAttribute('data-camera-flipped') === 'true',
    'Pilihan arah kamera tidak sampai ke peserta lain.');
  await flipCamera.click();
  await eventually(async () => await guestCamera.getAttribute('data-camera-flipped') === null,
    'Arah asli kamera tidak dipulihkan di peserta lain.');
  await setMeetingMenu(host, false);
  assert.ok(await guest.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
  await button(guest, 'Aktifkan mode gelap').click();
  assert.equal(await guest.locator('.app-shell.theme-dark').count(), 1);
  await button(guest, 'Aktifkan mode terang').click();
  assert.equal(await guest.locator('.app-shell.theme-dark').count(), 0);
  const guestQuality = guest.locator('[aria-label="Kualitas koneksi"]');
  if (turnMode === '1' || turnMode === 'tls') {
    const expected = turnMode === 'tls' ? 'TURN TLS' : 'TURN';
    await eventually(async () => (await guestQuality.innerText()).includes(expected), `Indikator ${expected} tidak terlihat.`);
  }
  await button(guest, 'Mikrofon').click();
  await eventually(() => host.locator('audio').count(), 'Audio tamu tidak diterima.');

  const roomUrl = host.url();
  await host.locator('.tool-back').click();
  const floating = host.locator('.video-room--floating');
  await floating.waitFor();
  await playable(floating.locator('video[data-recording-source="camera"]'));
  await host.locator('input[type=search]').fill('Terbilang');
  await host.getByRole('button', { name: /^Terbilang/ }).click();
  await host.getByRole('heading', { name: 'Terbilang', exact: true }).waitFor();
  await floating.waitFor();
  if (process.env.SMOKE_SCREENSHOT_DIR) {
    await host.screenshot({ path: process.env.SMOKE_SCREENSHOT_DIR + '/meeting-floating.png' });
  }
  assert.equal(await guest.locator('.video-room__tile').count(), 2);
  await button(host, 'Buka kembali rapat').click();
  assert.equal(host.url(), roomUrl);
  assert.equal(await floating.count(), 0);
  await playable(host.locator('video[data-recording-source="camera"]'));

  await button(host, 'Game').click();
  await button(guest, 'Game').click();
  await button(host, 'Mulai game').click();
  const games = [host, guest].map((page) => page.locator('.video-room__game'));
  for (const game of games) await game.getByRole('group', { name: 'Papan Tic-tac-toe' }).waitFor();
  await eventually(async () => {
    for (const page of [host, guest]) {
      const join = button(page, 'Ikut main');
      if (await join.isVisible()) await join.click();
    }
    return (await Promise.all(games.map((game) => game.getByRole('status').innerText()))).some((status) => status.includes('Giliran Anda'));
  }, 'Game masih menunggu pemain.');
  for (const [index, cell] of [1, 4, 2, 5, 3].entries()) {
    const mark = index % 2 === 0 ? 'X' : 'O';
    const options = games.map((game) => game.getByRole('button', { name: `Kotak ${cell}`, exact: true }));
    await eventually(async () => {
      for (const option of options) {
        if (await option.isEnabled()) {
          await option.click();
          return true;
        }
      }
      return false;
    }, 'Giliran game tidak bisa dimainkan.');
    for (const game of games) await game.getByRole('button', { name: `Kotak ${cell} · ${mark}`, exact: true }).waitFor();
  }
  for (const game of games) assert.match(await game.getByRole('status').innerText(), /menang/);
  if (process.env.SMOKE_SCREENSHOT_DIR) {
    await guest.screenshot({ path: process.env.SMOKE_SCREENSHOT_DIR + '/meeting-game-mobile.png' });
  }
  for (const page of [host, guest]) {
    const closeGame = button(page, 'Tutup game');
    if (await closeGame.isVisible()) await closeGame.click();
    await button(page, 'Tutup panel').click();
  }

  await button(host, 'Chat').click();
  await host.getByLabel('Tulis pesan').fill('Halo dari presenter sintetis.');
  await button(host, 'Kirim pesan').click();
  await eventually(() => guest.locator('.video-room__unread').isVisible(), 'Indikator chat belum terbaca tidak muncul.');
  await button(guest, 'Chat').click();
  await guest.getByRole('log').getByText('Halo dari presenter sintetis.', { exact: true }).waitFor();
  assert.equal(await guest.locator('.video-room__unread').count(), 0);
  await guest.getByLabel('Tulis pesan').fill('Pesan diterima di layar ponsel.');
  await guest.getByLabel('Tulis pesan').press('Enter');
  await eventually(() => host.getByRole('log').getByText('Pesan diterima di layar ponsel.', { exact: true }).isVisible(), 'Balasan chat tidak diterima.');
  assert.ok(await guest.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
  if (process.env.SMOKE_SCREENSHOT_DIR) {
    await host.screenshot({ path: process.env.SMOKE_SCREENSHOT_DIR + '/meeting-chat-desktop.png' });
    await guest.screenshot({ path: process.env.SMOKE_SCREENSHOT_DIR + '/meeting-chat-mobile.png' });
  }
  await button(host, 'Tutup panel').click();
  await button(guest, 'Tutup panel').click();
  await button(host, 'Peserta').click();
  assert.equal(await host.locator('.video-room__people li').count(), 2);
  await button(host, 'Tutup panel').click();

  await button(host, 'Layar penuh').click();
  await eventually(() => host.evaluate(() => document.fullscreenElement?.classList.contains('video-room')), 'Ruang tidak masuk layar penuh.');
  assert.equal(await host.locator(':fullscreen .video-room__brand .brand-mark').count(), 1);
  assert.equal(await host.locator(':fullscreen .video-room__brand strong').innerText(), 'fatihhuddletools');
  await button(host, 'Keluar layar penuh').click();
  await eventually(() => host.evaluate(() => document.fullscreenElement === null), 'Ruang masih layar penuh.');
  assert.equal(await host.locator('.video-room__tile').count(), 2);

  await observer.goto(host.url());
  const [meetingTab] = await Promise.all([observer.waitForEvent('popup'), observer.getByRole('link', { name: 'Buka tab rapat' }).click()]);
  await meetingTab.waitForLoadState('domcontentloaded');
  assert.equal(new URL(meetingTab.url()).searchParams.get('view'), 'meeting');
  assert.equal(new URL(meetingTab.url()).hash, new URL(host.url()).hash);
  await meetingTab.getByLabel('Nama tampilan').fill('Pengamat Sintetis');
  assert.equal(await meetingTab.locator('.app-shell').count(), 0);
  assert.equal(await meetingTab.locator('.video-room__brand .brand-mark').count(), 1);
  assert.equal(await meetingTab.locator('.video-room__brand strong').innerText(), 'fatihhuddletools');
  await button(meetingTab, 'Bergabung').click();
  await eventually(async () => await host.locator('.video-room__tile').count() === 3, 'Peserta ketiga tidak masuk.');
  await playable(meetingTab.locator('video[data-recording-source="camera"]'));
  assert.ok(await checkGallery(meetingTab, 3));
  assert.equal(new URL(meetingTab.url()).searchParams.get('view'), 'meeting');
  await button(meetingTab, 'Keluar').click();
  await eventually(async () => await host.locator('.video-room__tile').count() === 2, 'Peserta ketiga belum keluar.');

  await setMeetingMenu(host, true);
  await button(host, 'Fokus pembicara').click();
  assert.equal(await host.locator('.video-room__tile[data-spotlight=true]').count(), 1);
  await button(host, 'Fokus pembicara').click();
  await button(host, 'Blur latar').click();
  await eventually(async () => await button(host, 'Blur latar').getAttribute('aria-pressed') === 'true', 'Blur tidak aktif.');
  await button(host, 'Blur latar').click();
  await setMeetingMenu(host, false);

  await button(host, 'Bagikan layar').click();
  await playable(screen(guest));
  await eventually(async () => (await guest.getByText('Audio layar dibagikan', { exact: true }).isVisible()) &&
    await guest.locator('audio').count() === 2, 'Trek audio layar tidak diterima bersama mikrofon.');
  await button(host, 'Pointer').click();
  const box = await screen(host).boundingBox();
  assert.ok(box);
  const pointerStart = performance.now();
  await host.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await eventually(() => guest.locator('.video-room__pointer').isVisible(), 'Pointer tidak diterima.', 5000, 15);
  const pointerLatency = Math.round(performance.now() - pointerStart);
  await eventually(async () => !await guest.locator('.video-room__pointer').isVisible(), 'Pointer tidak menghilang.');

  await setMeetingMenu(host, true);
  await button(host, 'Rekam lokal').click();
  const notification = guest.getByRole('status').filter({ hasText: 'Merekam lokal' });
  await eventually(() => notification.isVisible(), 'Indikator rekaman tidak diterima.');
  await playable(screen(host));
  await setMeetingMenu(host, false);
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
  const guestRtt = await guestQuality.innerText();
  if (process.env.SMOKE_SCREENSHOT_DIR) {
    await host.screenshot({ path: process.env.SMOKE_SCREENSHOT_DIR + '/video-room-desktop.png' });
    await guest.screenshot({ path: process.env.SMOKE_SCREENSHOT_DIR + '/video-room-mobile.png' });
  }
  await button(guest, 'Keluar').click();
  await eventually(async () => await host.locator('.video-room__tile').count() === 1, 'Tamu masih tampil setelah keluar.');
  await button(host, 'Kecilkan rapat').click();
  await floating.waitFor();
  await button(host, 'Keluar').click();
  await floating.waitFor({ state: 'detached' });
  assert.equal(new URL(host.url()).searchParams.has('videoRoom'), false);
  assert.deepEqual(errors, []);
  console.log(`Video room smoke passed. Host: ${rtt}. Guest: ${guestRtt}. Pointer observation including browser automation: ${pointerLatency} ms.`);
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
