import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ serviceWorkers: 'block' });
  page.setDefaultTimeout(10000);
  const posts = [];
  await page.route('**/api/**', route => {
    if (route.request().method() === 'GET') return route.continue();
    posts.push(route.request().url());
    return route.abort();
  });
  await page.goto(process.env.SMOKE_URL ?? 'http://127.0.0.1:10000/');
  async function open(id, query) {
    await page.locator('#directory-query').fill(query);
    await page.locator('#open-' + id).click();
    await page.locator('.tool-content').waitFor();
  }
  const back = () => page.locator('.tool-back').click();
  await open('finance-personal', 'impor transaksi csv pribadi');
  const csv = page.getByLabel('Pilih file transaksi CSV');
  await csv.setInputFiles({ name: 'large.csv', mimeType: 'text/csv', buffer: Buffer.alloc(5 * 1024 * 1024 + 1) });
  await page.getByText('Ukuran file CSV maksimal 5 MB.').waitFor();
  await csv.setInputFiles({
    name: 'retry.csv', mimeType: 'text/csv',
    buffer: Buffer.from('date,type,description,category,amount,account\n2026-01-01,expense,Kopi,Makan,25000,Kas'),
  });
  await page.getByText('1 baris valid · 0 baris bermasalah', { exact: true }).waitFor();
  await back();
  await open('split-bill', 'Bagi Tagihan');
  await page.getByRole('button', { name: 'Item', exact: true }).click();
  await page.keyboard.type('Kopi');
  await page.getByPlaceholder('Harga', { exact: true }).fill('25000');
  await page.keyboard.press('Enter');
  const names = page.getByPlaceholder('Nama item');
  assert.equal(await names.count(), 2);
  assert.equal(await names.first().inputValue(), 'Kopi');
  assert.ok(await names.last().evaluate(input => input === document.activeElement));
  await back();

  await open('engineering-data', 'Grafik Data');
  const search = page.locator('#engineering-tool-search');
  await search.fill('Konversi Satuan');
  await search.press('Enter');
  await page.locator('#engineering-menu button[aria-pressed=true]').filter({ hasText: 'Konversi Satuan' }).waitFor();
  await back();

  await open('timer-stopwatch', 'Timer');
  await page.getByLabel('Detik').press('Enter');
  await page.getByRole('button', { name: 'Jeda' }).waitFor();
  await back();

  await open('ai-research-studio', 'AI Research Studio');
  await page.locator('input[type=file]').setInputFiles(['a.txt', 'b.txt'].map(name => ({
    name, mimeType: 'text/plain', buffer: Buffer.from('Synthetic ' + name),
  })));
  const consent = page.getByLabel(/Saya paham sumber/);
  await page.getByText('2 dipilih · 2 sumber').waitFor();
  await consent.check();
  await page.getByLabel('Gunakan a.txt sebagai sumber').uncheck();
  assert.equal(await consent.isChecked(), false);
  await back();
  await open('ai-research-studio', 'AI Research Studio');
  await page.getByText('1 dipilih · 2 sumber').waitFor();
  assert.equal(await page.getByLabel('Gunakan b.txt sebagai sumber').isChecked(), true);
  assert.equal(await consent.isChecked(), false);
  assert.deepEqual(posts, []);
  console.log('Split Bill, Engineering, Timer and Research selection passed with zero API writes.');
} finally {
  await browser.close();
}
