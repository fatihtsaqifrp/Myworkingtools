import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright';

const browser = await chromium.launch({ headless: true, ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH } : {}), args: ['--no-sandbox'] });
try {
  const context = await browser.newContext({ acceptDownloads: true, viewport: { width: 360, height: 820 } });
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const page = await context.newPage();
  await page.addInitScript(() => localStorage.setItem('fwt-language', 'en'));
  const pageErrors = [];
  const externalRequests = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));
  page.on('request', (request) => { if (!new URL(request.url()).host.startsWith('127.0.0.1')) externalRequests.push(request.url()); });
  await page.goto(process.env.SMOKE_URL ?? 'http://127.0.0.1:10000/', { waitUntil: 'networkidle' });
  await page.locator('input[type="search"]').fill('password generator');
  await page.getByRole('button', { name: /Password Generator/ }).click();
  await page.getByText('Your password will appear here after you generate one.').waitFor({ state: 'visible' });
  await page.getByRole('button', { name: 'Try with example' }).click();
  const output = page.getByLabel('Generated password');
  await output.waitFor({ state: 'visible' });
  const password = await output.innerText();
  assert.equal(password.length, 20);
  assert.match(password, /[a-z]/); assert.match(password, /[A-Z]/); assert.match(password, /[0-9]/); assert.match(password, /[^a-zA-Z0-9]/);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true, 'no horizontal overflow at 360px');
  await page.getByRole('button', { name: 'Copy', exact: true }).click();
  await page.getByRole('status').filter({ hasText: 'Password copied to clipboard.' }).waitFor({ state: 'visible' });
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), password);
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download .txt' }).click();
  const download = await downloadPromise;
  assert.equal(download.suggestedFilename(), 'password.txt');
  assert.equal((await readFile(await download.path(), 'utf8')), password);
  await page.getByRole('button', { name: 'Reset' }).click();
  await page.getByText('Your password will appear here after you generate one.').waitFor({ state: 'visible' });

  await page.getByRole('button', { name: 'Ganti ke Bahasa Indonesia' }).click();
  await page.getByRole('button', { name: /Semua Alat/ }).click();
  await page.locator('input[type="search"]').fill('Pembuat Password');
  await page.getByRole('button', { name: /Pembuat Password/ }).click();
  await page.setViewportSize({ width: 1280, height: 900 });
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true, 'no horizontal overflow on desktop');
  await page.getByRole('button', { name: 'Coba dengan contoh' }).click();
  assert.equal((await page.getByLabel('Password yang dibuat').innerText()).length, 20);
  assert.deepEqual(pageErrors, [], `page errors: ${pageErrors.join('; ')}`);
  assert.deepEqual(externalRequests, [], `external requests: ${externalRequests.join('; ')}`);
  console.log('Password generator production smoke passed: ID/EN search, local generation, clipboard, download contents, reset, and 360px layout.');
  await context.close();
} finally { await browser.close(); }
