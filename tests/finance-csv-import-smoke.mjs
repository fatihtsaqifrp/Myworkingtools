import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright';

const browser = await chromium.launch({
  headless: true,
  ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH } : {}),
  args: ['--no-sandbox'],
});

try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const pageErrors = [];
  const externalRequests = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));
  page.on('request', (request) => { if (!new URL(request.url()).host.startsWith('127.0.0.1')) externalRequests.push(request.url()); });
  await page.goto(process.env.SMOKE_URL ?? 'http://127.0.0.1:10000/', { waitUntil: 'networkidle' });
  await page.locator('input[type="search"]').fill('Keuangan Pribadi');
  await page.getByRole('button').filter({ hasText: 'Keuangan Pribadi' }).first().click();
  await page.getByRole('button', { name: 'Impor CSV', exact: true }).click();
  await page.getByRole('heading', { name: 'Impor transaksi dari CSV' }).waitFor({ state: 'visible' });
  const templateDownloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Unduh template CSV' }).click();
  const templateDownload = await templateDownloadPromise;
  assert.equal(templateDownload.suggestedFilename(), 'template-transaksi-personal.csv');
  assert.match(await readFile(await templateDownload.path(), 'utf8'), /date,type,description,category,amount,account/);
  const file = page.getByLabel('Pilih file transaksi CSV');
  const date = new Date().toISOString().slice(0, 10);
  const csv = `date,type,description,category,amount,account\n${date},expense,Coffee import smoke,Makan,25000,Kas\n${date},income,Salary import smoke,Gaji,1000000,Bank\n2026-02-31,expense,Invalid date,Makan,1000,Kas\n`;
  await file.setInputFiles({ name: 'finance-smoke.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) });
  try {
    await page.getByText('2 baris valid · 1 baris bermasalah', { exact: false }).waitFor({ state: 'visible' });
  } catch (error) {
    console.error('Finance CSV UI state:', await page.locator('body').innerText());
    throw error;
  }
  assert.equal(await page.getByRole('button', { name: 'Impor 2 baris valid' }).isEnabled(), true);
  await page.getByRole('button', { name: 'Impor 2 baris valid' }).click();
  await page.getByRole('status').filter({ hasText: '2 transaksi diimpor' }).waitFor({ state: 'visible' });
  await page.getByRole('button', { name: 'Transaksi', exact: true }).click();
  await page.getByText('Coffee import smoke', { exact: true }).waitFor({ state: 'visible' });
  await page.getByText('Salary import smoke', { exact: true }).waitFor({ state: 'visible' });

  await page.getByRole('button', { name: 'Impor CSV', exact: true }).click();
  await file.setInputFiles({ name: 'finance-smoke.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) });
  await page.getByRole('button', { name: 'Impor 2 baris valid' }).click();
  await page.getByRole('status').filter({ hasText: '0 transaksi diimpor. 2 duplikat dilewati.' }).waitFor({ state: 'visible' });
  await page.getByRole('button', { name: 'Transaksi', exact: true }).click();
  assert.equal(await page.getByText('Coffee import smoke', { exact: true }).count(), 1);

  await page.reload({ waitUntil: 'networkidle' });
  await page.locator('input[type="search"]').fill('Keuangan Pribadi');
  await page.getByRole('button').filter({ hasText: 'Keuangan Pribadi' }).first().click();
  await page.getByRole('button', { name: 'Transaksi', exact: true }).click();
  await page.getByText('Coffee import smoke', { exact: true }).waitFor({ state: 'visible' });

  await page.getByRole('button', { name: 'Kembali ke Hasil pencarian', exact: true }).click();
  await page.locator('input[type="search"]').fill('Keuangan Perusahaan');
  await page.getByRole('button').filter({ hasText: 'Keuangan Perusahaan' }).first().click();
  await page.getByRole('button', { name: 'Impor CSV', exact: true }).click();
  const businessCsv = `date,type,description,category,amount\n${date},expense,Business import smoke,Operasional,75000\n`;
  await page.getByLabel('Pilih file transaksi CSV').setInputFiles({ name: 'business-smoke.csv', mimeType: 'text/csv', buffer: Buffer.from(businessCsv) });
  await page.getByRole('button', { name: 'Impor 1 baris valid' }).click();
  await page.getByRole('button', { name: 'Jurnal & transaksi', exact: true }).click();
  await page.getByText('Business import smoke', { exact: true }).waitFor({ state: 'visible' });
  assert.equal(await page.getByText('Coffee import smoke', { exact: true }).count(), 0, 'personal ledger entries stay out of business book');

  assert.deepEqual(pageErrors, [], `page errors: ${pageErrors.join('; ')}`);
  assert.deepEqual(externalRequests, [], `unexpected external requests: ${externalRequests.join('; ')}`);
  console.log('Production finance CSV smoke passed: local preview, invalid-row report, import, duplicate skip, and IndexedDB persistence.');
} finally {
  await browser.close();
}
