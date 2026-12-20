import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { readFile } from 'node:fs/promises';

const url = process.env.SMOKE_URL ?? 'http://127.0.0.1:10000/';
const browser = await chromium.launch({
  args: ['--no-sandbox'],
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined,
});
const context = await browser.newContext();
const page = await context.newPage();
context.setDefaultTimeout(8000);
async function tool(tab, name) {
  await tab.locator('input[type="search"]').fill(name);
  await tab.getByRole('button').filter({ hasText: name }).first().click();
}
async function add(tab, name) {
  await tab.getByPlaceholder('Profil orang baru').fill(name);
  await tab.getByRole('button', { name: 'Profil', exact: true }).click();
  await tab.getByText(/Menyimpan perubahan/).waitFor({ state: 'hidden' });
}
try {
  const response = await page.goto(url);
  const csp = response.headers()['content-security-policy'];
  assert(csp.includes("frame-ancestors 'none'") && !/script-src[^;]*unsafe-inline/.test(csp));
  await page.locator('input[type="search"]').waitFor();
  await page.evaluate(() => localStorage.setItem('office.docs.title', JSON.stringify('Before')));
  await page.reload();
  await tool(page, 'Backup lokal');
  await page.getByRole('button', { name: 'Pulihkan salinan' }).waitFor();
  await page.evaluate(() => localStorage.setItem('office.docs.title', JSON.stringify('After')));
  page.once('dialog', (dialog) => dialog.accept());
  await Promise.all([page.waitForEvent('load'), page.getByRole('button', { name: 'Pulihkan salinan' }).click()]);
  assert.equal(await page.evaluate(() => localStorage.getItem('office.docs.title')), '"Before"');
  await tool(page, 'Backup lokal');
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Unduh salinan' }).first().click(),
  ]);
  const backup = JSON.parse(await readFile(await download.path(), 'utf8'));
  assert.equal(backup.data.localStorage['office.docs.title'], '"After"');
  await page.reload();
  await tool(page, 'Keuangan Pribadi');
  await page.getByPlaceholder('Profil orang baru').waitFor();
  const other = await context.newPage();
  await other.goto(url);
  await tool(other, 'Keuangan Pribadi');
  await other.getByPlaceholder('Profil orang baru').waitFor();
  await add(page, 'First');
  await add(other, 'Second');
  await other.getByText(/Data telah berubah di tab lain/).waitFor();
  await page.reload();
  await tool(page, 'Keuangan Pribadi');
  await page.getByPlaceholder('Profil orang baru').waitFor();
  assert.equal(await page.locator('option').filter({ hasText: 'First' }).count(), 1);
  assert.equal(await page.locator('option').filter({ hasText: 'Second' }).count(), 0);
  await page.reload();
  await tool(page, 'Backup lokal');
  page.once('dialog', (dialog) => dialog.accept());
  const partial = {
    version: 1,
    data: { localStorage: { 'office.docs.similarity.mode': 'auto' }, finance: null, research: null },
  };
  await Promise.all([
    page.waitForEvent('load'),
    page.getByLabel('Pulihkan dari file').setInputFiles({
      name: 'partial.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(partial)),
    }),
  ]);
  assert.equal(await page.evaluate(() => localStorage.getItem('office.docs.title')), '"Before"');
  assert.equal(await page.evaluate(() => localStorage.getItem('office.docs.similarity.mode')), 'auto');
  await tool(page, 'Keuangan Pribadi');
  await page.getByPlaceholder('Profil orang baru').waitFor();
  assert.equal(await page.locator('option').filter({ hasText: 'First' }).count(), 1);
  console.log('Automatic snapshot, recovery, rollback copy, CSP and concurrent finance writes passed');
} catch (error) {
  console.error((await page.locator('body').innerText()).slice(-700));
  throw error;
} finally {
  await browser.close();
}
