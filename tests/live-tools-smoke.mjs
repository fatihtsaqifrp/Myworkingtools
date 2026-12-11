import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const base = process.env.SMOKE_URL ?? 'http://127.0.0.1:10000/';
const browser = await chromium.launch();
const messages = [];


async function page(name) {
  const context = await browser.newContext({ permissions: ['clipboard-read', 'clipboard-write'] });
  await context.addInitScript(() => localStorage.setItem('fwt-language', 'en'));
  context.setDefaultTimeout(10_000);
  const result = await context.newPage();
  result.on('pageerror', error => messages.push(name + ': ' + error.message));
  return result;
}

try {
  const host = await page('host');
  const guest = await page('guest');
  await host.goto(new URL('?liveClipboard=', base).href);
  await host.getByRole('button', { name: 'Create a session' }).click();
  const link = await host.getByRole('textbox', { name: 'Invitation link' }).inputValue();
  assert.match(link, /liveClipboard=[A-Z2-9]{6}#key=[\w-]{43}$/);
  await host.getByRole('img', { name: 'Invitation QR code' }).waitFor();
  await guest.goto(link);
  await guest.getByRole('button', { name: 'Join session' }).click();
  await guest.getByText(/Connected · End-to-end encrypted · 2/).waitFor();

  let envelope;
  host.on('request', request => {
    if (request.url().endsWith('/events')) envelope = request.postDataJSON();
  });
  await host.bringToFront();
  await host.evaluate(() => navigator.clipboard.writeText('Private test phrase'));
  await host.getByRole('button', { name: 'Paste & send from clipboard' }).click();
  await guest.getByText('Private test phrase', { exact: true }).waitFor();
  assert.ok(envelope?.ciphertext);
  assert.equal(JSON.stringify(envelope).includes('Private test phrase'), false);
  await guest.bringToFront();
  await guest.getByRole('button', { name: 'Copy text' }).click();
  assert.equal(await guest.evaluate(() => navigator.clipboard.readText()), 'Private test phrase');

  const image = Buffer.from(await guest.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.getContext('2d').fillRect(0, 0, 50, 50);
    return canvas.toDataURL().split(',')[1];
  }), 'base64');
  await guest.locator('input[type=file]').setInputFiles({ name: 'sample.png', mimeType: 'image/png', buffer: image });
  await host.getByRole('img', { name: 'Clipboard image' }).waitFor();
  await host.evaluate(bytes => {
    const data = new DataTransfer();
    data.items.add(new File([new Uint8Array(bytes)], 'pasted.png', { type: 'image/png' }));
    document.body.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }));
  }, [...image]);
  await guest.getByRole('img', { name: 'Clipboard image' }).nth(1).waitFor();

  await guest.getByRole('button', { name: 'Clear & close session' }).click();
  await host.getByText('The session was closed or expired.').waitFor();
  assert.equal(await host.getByText('Private test phrase', { exact: true }).count(), 0);
  assert.equal(new URL(host.url()).hash, '');

  await host.goto(new URL('?liveGame=', base).href);
  await host.getByRole('textbox', { name: 'Nickname' }).fill('Ada');
  await host.getByRole('button', { name: 'Create a room' }).click();
  await guest.goto(await host.getByRole('textbox', { name: 'Invitation link' }).inputValue());
  await guest.getByRole('textbox', { name: 'Nickname' }).fill('Bima');
  await guest.getByRole('button', { name: 'Join room' }).click();

  async function start(mode) {
    await host.getByRole('button', { name: new RegExp(mode) }).click();
    await host.getByRole('button', { name: 'Start game' }).click();
    await guest.getByRole('heading', { name: new RegExp(mode) }).waitFor();
  }
  async function lobby() {
    await host.getByRole('button', { name: 'Return to lobby' }).click();
    await guest.getByRole('heading', { name: 'Leaderboard' }).waitFor();
  }

  await start('Connect Four');
  const column = (p, index) => p.getByRole('button', { name: 'Drop disc into column ' + index, exact: true });
  for (let move = 0; move < 3; move++) {
    await column(host, 1).click();
    await column(guest, 2).click();
  }
  await column(host, 1).click();
  await guest.getByText('Round complete. · Ada').waitFor();
  await lobby();

  await start('Battleship Grid');
  for (const p of [host, guest]) {
    await p.getByRole('button', { name: 'Random placement' }).click();
    await p.getByRole('button', { name: 'Fleet ready' }).click();
  }
  await host.getByRole('button', { name: 'Target A1', exact: true }).click();
  await host.getByRole('button', { name: /^Target A1 (hit|miss)$/ }).waitFor();
  await guest.getByRole('button', { name: 'Target C2', exact: true }).click();
  await guest.getByRole('button', { name: /^Target C2 (hit|miss)$/ }).waitFor();
  await lobby();

  await start('Tap Tug-of-War');
  await host.getByRole('button', { name: /Pull!/ }).click();
  await guest.getByText('💥', { exact: true }).waitFor();
  await lobby();

  await start('Quick Draw Duel');
  await host.getByRole('button', { name: 'Get ready…' }).click();
  await guest.getByText(/Foul · a player fired before the signal/).waitFor();
  await lobby();

  await start('Co-op Rhythm Sync');
  await guest.getByText('Harmony combo · 0/16').waitFor();
  await guest.getByRole('button', { name: 'Rhythm audio' }).click();
  await lobby();

  await start('Co-op Defusal');
  await guest.getByText(/Manual. Ask the operator/).waitFor();
  const mapping = await guest.locator('dl').evaluate(root => Object.fromEntries([...root.children].map(row => [row.children[0].textContent, row.children[1].textContent])));
  for (let progress = 0; progress < 5; progress++) {
    const symbol = await host.locator('.live-box .text-4xl').textContent();
    await host.getByRole('button', { name: new RegExp('· ' + mapping[symbol] + '$') }).click();
    await guest.getByText('Modules · ' + (progress + 1) + '/5').waitFor();
  }
  await guest.getByText(/Panel secured!/).waitFor();
  await lobby();

  await start('Co-op Canvas & Postcard');
  await host.getByRole('button', { name: '💖' }).click();
  const canvas = host.getByLabel('Shared drawing canvas');
  await canvas.click({ position: { x: 30, y: 40 } });
  const remoteCanvas = guest.getByLabel('Shared drawing canvas');
  await guest.waitForFunction(() => {
    const canvas = document.querySelector('canvas[aria-label="Shared drawing canvas"]');
    return canvas && canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data.some((value, index) => index % 4 === 1 && value < 130);
  });
  const [download] = await Promise.all([
    guest.waitForEvent('download'),
    guest.getByRole('button', { name: 'Download PNG postcard' }).click(),
  ]);
  assert.equal(download.suggestedFilename(), 'live-postcard.png');
  assert.ok(await remoteCanvas.isVisible());
  await host.getByRole('button', { name: 'Leave room' }).click();
  await guest.getByText(/Bima · Host/).waitFor();
  await guest.getByRole('button', { name: 'Return to lobby' }).click();
  assert.equal(messages.length, 0, messages.join('\n'));
  console.log('Clipboard text/image transfer, room close, seven game modes, postcard download and host migration passed.');
} finally {
  await browser.close();
}
