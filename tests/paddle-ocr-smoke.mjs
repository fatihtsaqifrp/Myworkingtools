import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { chromium } from 'playwright';

const port = 19237;
const origin = `http://127.0.0.1:${port}`;
const server = spawn(process.execPath, ['server/index.mjs'], {
  env: { ...process.env, PORT: String(port), ENABLE_ILOGBOOK_AUTOMATION: 'false' },
  stdio: ['ignore', 'pipe', 'inherit'],
});
let browser;
try {
  await once(server.stdout, 'data');
  browser = await chromium.launch();
  const page = await browser.newPage({ serviceWorkers: 'block' });
  page.setDefaultTimeout(30000);
  const uploads = [];
  page.on('request', request => {
    if (request.method() === 'POST' || request.url().includes('/api/ocr')) uploads.push(request.url());
  });
  page.on('pageerror', console.error);

  async function openTool(id, title) {
    await page.goto(origin);
    await page.locator('input[type=search]').first().waitFor();
    await page.keyboard.press('Control+k');
    await page.locator('[role=combobox]').fill(title);
    await page.locator('#palette-' + id).click();
    await page.locator('select:has(option[value=paddle])').waitFor();
  }
  await openTool('ocr', 'Ekstrak teks dari PDF');
  const picker = page.locator('select:has(option[value=paddle])');
  assert.equal(await picker.inputValue(), 'paddle');
  await page.locator('input[type=file]').first().setInputFiles('test-fixtures/scan.pdf');
  await picker.selectOption('space');
  assert(await page.getByRole('button', { name: /Mulai OCR dengan OCR.space/ }).isDisabled());
  await page.getByRole('checkbox').check();
  await picker.selectOption('paddle');
  await picker.selectOption('space');
  assert.equal(await page.getByRole('checkbox').isChecked(), false);
  await picker.selectOption('paddle');
  await page.getByRole('button', { name: /Mulai OCR dengan PaddleOCR/ }).click();
  await page.locator('textarea[readonly], [role=alert]').first().waitFor();
  if (await page.locator('[role=alert]').count()) throw Error(await page.locator('[role=alert]').first().innerText());
  const text = await page.locator('textarea[readonly]').first().inputValue();
  assert.match(text, /Coffee[\s\S]*37000/i);
  await openTool('bulk-ocr', 'Ambil teks dari gambar');
  const buffer = Buffer.from(await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 720;
    canvas.height = 230;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = 'white';
    ctx.fillRect(0, 0, 720, 230);
    ctx.fillStyle = 'black';
    ctx.font = '32px sans-serif';
    ctx.fillText('Tagihan Kopi Susu', 22, 62);
    ctx.fillText('TOTAL Rp 25.000', 22, 140);
    return canvas.toDataURL().split(',')[1];
  }), 'base64');
  await page.locator('input[type=file]').first().setInputFiles(['a.png','b.png'].map(name => ({ name, mimeType: 'image/png', buffer })));
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: /Ekstrak teks dan unduh TXT/ }).click();
  const { readFile } = await import('node:fs/promises');
  const output = await readFile(await (await download).path(), 'utf8');
  assert.match(output, /a.png[\s\S]*Tagihan Kopi Susu[\s\S]*b.png[\s\S]*25.000/);
  await page.getByRole('button', { name: 'Buka di Notebook Riset' }).click();
  await page.getByText('hasil_ocr.txt', { exact: true }).waitFor();
  await page.getByRole('tab', { name: 'Rangkuman' }).click();
  assert.equal(await page.getByRole('button', { name: 'Buat rangkuman' }).isDisabled(), true);
  assert.deepEqual(uploads, []);
  console.log('PaddleOCR passed PDF, batch, cloud consent and local processing checks.');
} finally {
  await browser?.close();
  server.kill();
}
