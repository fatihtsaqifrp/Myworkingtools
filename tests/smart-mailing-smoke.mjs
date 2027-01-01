import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { mkdir, readFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import { PDFDocument } from 'pdf-lib';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { newAddress } from '../src/utils/smart-mailing/model.ts';

const url = process.env.SMOKE_URL ?? 'http://127.0.0.1:10000';
const screenshots = 'test-artifacts/smart-mailing';
const fileInput = (name, buffer) => ({ name, mimeType: 'application/json', buffer });
const key = 'smart-mailing:v1:workspace';
const sender = { ...newAddress('sender'), fields: { companyName: 'QA Sender', address: 'Jl. Merpati 12\nLantai 2' } };
const bca = { ...newAddress('recipient'), fields: { companyName: 'BCA QA', address: 'Jl. Kenanga 21', branch: 'Bogor' } };
const mandiri = { ...newAddress('recipient'), fields: { companyName: 'Mandiri QA', address: 'Jl. Anggrek 7' } };
const sampleSeed = fileInput('smart-mailing-qa.json', Buffer.from(JSON.stringify({
  version: 1, seedVersion: 'smoke-test', addresses: [bca, mandiri, sender],
})));

await mkdir(screenshots, { recursive: true });
const browser = await chromium.launch({ headless: true, ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH
  ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH } : {}), args: ['--no-sandbox'] });
const context = await browser.newContext({ acceptDownloads: true, viewport: { width: 1365, height: 950 } });
const page = await context.newPage();
const pageErrors = [];
page.on('pageerror', (error) => pageErrors.push(error.message));
const panel = page.locator('.smail');
const button = (name) => panel.getByRole('button', { name, exact: true });
async function openTool(title) {
  await page.locator('input[type="search"]').first().fill(title);
  await page.getByRole('button').filter({ hasText: title }).first().click();
}
async function openMailing() {
  await openTool('Smart Mailing');
  await panel.getByRole('heading', { name: /Smart Mailing/ }).waitFor();
}
const state = () => page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? 'null'), key);

try {
  await page.addInitScript(() => localStorage.setItem('fwt-language', 'en'));
  await page.goto(url);
  await openMailing();
  await button('Import & Export').click();
  await panel.getByLabel('Address file').setInputFiles(sampleSeed);
  await button('Apply import').click();
  await panel.getByText('Import saved.', { exact: false }).waitFor();
  assert.equal((await state()).addresses.length, 3);
  await panel.getByLabel('Address file').setInputFiles(sampleSeed);
  await button('Apply import').click();
  await panel.getByText('This seed version has already been loaded.').waitFor();
  await button('Quick Print').click();
  await panel.getByRole('button', { name: /Sender · Choose sender/ }).click();
  await panel.getByRole('button', { name: /QA Sender/ }).click();
  await panel.locator('.smail-check-row').filter({ hasText: 'BCA QA' }).getByRole('checkbox').check();
  await panel.getByLabel('Recipient copies').fill('3');
  await panel.getByText('6 boxes', { exact: true }).waitFor();
  await panel.locator('.smail-check-row').filter({ hasText: 'Mandiri QA' }).getByRole('checkbox').check();
  await panel.getByLabel('Recipient copies').nth(1).fill('2');
  await panel.getByText('10 boxes', { exact: true }).waitFor();
  await panel.locator('canvas[aria-label="PDF preview page"]').waitFor();
  await page.waitForFunction(() => document.querySelector('.smail-preview-viewport canvas')?.style.height);
  await page.screenshot({ path: `${screenshots}/desktop-light.png`, fullPage: true });
  const pdfDownload = page.waitForEvent('download');
  await button('Download PDF').click();
  const pdfPath = await (await pdfDownload).path();
  const pdfBytes = await readFile(pdfPath);
  const pdf = await PDFDocument.load(pdfBytes);
  assert.equal(pdf.getPageCount(), 2);
  const task = getDocument({ data: Uint8Array.from(pdfBytes), useSystemFonts: true });
  try {
    const searchable = await task.promise;
    const printed = await (await searchable.getPage(1)).getTextContent();
    assert.equal(printed.items.filter(({ str }) => str === 'BCA QA').length, 3);
    assert.equal(printed.items.filter(({ str }) => str === 'QA Sender').length, 4);
  } finally { await task.destroy(); }
  await button('Save batch').click();
  await panel.getByLabel('Batch name').fill('Smoke batch');
  await panel.locator('form').getByRole('button', { name: 'Save batch', exact: true }).click();
  assert.equal((await state()).batches[0].name, 'Smoke batch');
  const printTabEvent = page.waitForEvent('popup');
  await button('Print').click();
  const printTab = await printTabEvent;
  await panel.getByText('PDF opened.', { exact: false }).waitFor();
  await printTab.close();
  assert.equal((await state()).history[0].status, 'print-requested');

  await button('Template Designer').click();
  await button('Duplicate template').click();
  const design = panel.locator('.smail-designer-surface');
  await design.getByRole('button', { name: 'Recipient box', exact: true }).click();
  const offset = panel.getByLabel('Y (mm)', { exact: true });
  await offset.fill('3');
  await button('Undo').click();
  assert.equal(await offset.inputValue(), '0');
  await button('Redo').click();
  assert.equal(await offset.inputValue(), '3');
  await panel.getByLabel('Height (mm)', { exact: true }).fill('52');
  const box = design.getByRole('button', { name: 'Recipient box', exact: true });
  await box.scrollIntoViewIfNeeded();
  const beforeDrag = await box.boundingBox();
  await page.mouse.move(beforeDrag.x + 20, beforeDrag.y + 16);
  await page.mouse.down();
  await page.mouse.move(beforeDrag.x + 40, beforeDrag.y + 19, { steps: 5 });
  await page.mouse.up();
  assert.ok(Number(await panel.getByLabel('X (mm)', { exact: true }).inputValue()) > 0);
  await button('Set as default').click();
  const templateId = (await state()).settings.defaultTemplateId;
  const testFont = [process.env.SMART_MAILING_TEST_FONT, '/System/Library/Fonts/Supplemental/Arial.ttf', '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf']
    .find((path) => path && existsSync(path));
  if (testFont) {
    await panel.getByLabel('Upload TTF, OTF, PNG, or JPG').setInputFiles(testFont);
    await page.waitForFunction((storageKey) => JSON.parse(localStorage.getItem(storageKey)).assets.length === 1, key);
  }
  await page.getByRole('button', { name: 'Dark mode', exact: false }).first().click();
  await page.waitForFunction(() => document.documentElement.dataset.colorMode === 'dark');
  await page.locator('.smail-button').first().evaluate((button) => Promise.allSettled(button.getAnimations().map((animation) => animation.finished)));
  await page.screenshot({ path: `${screenshots}/designer-dark.png`, fullPage: true, animations: 'disabled' });
  await page.reload();
  await openMailing();
  const persisted = await state();
  assert.equal(persisted.settings.defaultTemplateId, templateId);
  assert.equal(persisted.templates.find((entry) => entry.id === templateId).elements[0].height, 52);

  await button('Address Book').click();
  await panel.locator('.smail-list-row').filter({ hasText: 'BCA QA' }).getByRole('button', { name: 'Edit', exact: true }).click();
  await panel.getByLabel('Company name', { exact: true }).fill('BCA Edited');
  await button('Save address').click();
  await button('Print History').click();
  await button('Reprint').first().click();
  await page.locator('.smail-preview:visible').getByRole('button', { name: 'Download PDF', exact: true }).waitFor();
  const rerun = page.waitForEvent('download');
  await page.locator('.smail-preview:visible').getByRole('button', { name: 'Download PDF', exact: true }).click();
  const historyBytes = await readFile(await (await rerun).path());
  const historyDocument = getDocument({ data: Uint8Array.from(historyBytes), useSystemFonts: true });
  try {
    const text = (await (await (await historyDocument.promise).getPage(1)).getTextContent()).items.map(({ str }) => str).join(' ');
    assert.match(text, /BCA QA/);
    assert.doesNotMatch(text, /BCA Edited/);
  } finally { await historyDocument.destroy(); }

  await button('Address Book').click();
  await button('Add address').click();
  const addressHeading = panel.getByRole('heading', { name: 'Address details' });
  const localSearch = panel.getByLabel('Search addresses', { exact: true });
  assert.ok((await addressHeading.boundingBox()).y < (await localSearch.boundingBox()).y);
  await panel.getByLabel('Company name', { exact: true }).fill('QA Manual Draft');
  await button('Find public address with Gemini').click();
  const finderHeading = panel.getByRole('heading', { name: 'Find a public address with Gemini' });
  assert.ok((await finderHeading.boundingBox()).y < (await localSearch.boundingBox()).y);
  await button('Close').click();
  assert.equal(await panel.getByLabel('Company name', { exact: true }).inputValue(), 'QA Manual Draft');
  await button('Cancel').click();
  await button('Find public address with Gemini').click();
  await panel.getByLabel('Company name, branch, city, or official website').fill('QA Public Office');
  await page.route('**/api/ai/address-search', async (route) => {
    assert.deepEqual(route.request().postDataJSON(), { query: 'QA Public Office', consent: true });
    await route.fulfill({ json: { results: [{ companyName: 'QA Public Office', branch: 'Bogor', address: 'Jl. Nuri 9', city: 'Bogor', province: null,
      postalCode: null, phone: null, sources: [{ url: 'https://example.com/office', title: 'Official listing' }],
      searchedAt: new Date().toISOString(), verification: 'grounded' }] } });
  });
  assert.equal(await button('Search with Gemini').isDisabled(), true);
  await panel.getByRole('checkbox', { name: /I approve sending/ }).check();
  await button('Search with Gemini').click();
  await button('Review and edit').click();
  await button('Save address').click();
  assert.equal((await state()).addresses.find((item) => item.fields.companyName === 'QA Public Office').verification, 'review');

  await page.setViewportSize({ width: 390, height: 844 });
  await button('Quick Print').click();
  await panel.locator('.smail-check-row').filter({ hasText: 'BCA Edited' }).getByRole('checkbox').check();
  await panel.locator('canvas[aria-label="PDF preview page"]').waitFor();
  await page.screenshot({ path: `${screenshots}/mobile.png`, fullPage: true });
  assert.equal(await page.evaluate(() => document.querySelector('.smail').scrollWidth <= document.querySelector('.smail').clientWidth), true);

  await page.getByRole('button', { name: 'Back to Search results', exact: true }).click();
  await openTool('Local Backup');
  const backupEvent = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Unduh backup ke laptop' }).click();
  const backupPath = await (await backupEvent).path();
  const backup = JSON.parse(await readFile(backupPath, 'utf8'));
  assert.equal(JSON.parse(backup.data.localStorage[key]).seedVersions[0], 'smoke-test');
  if (testFont) assert.equal(backup.data.smartMailingAssets.length, 1);
  await page.evaluate((k) => localStorage.removeItem(k), key);
  await page.getByLabel('Pulihkan dari file').setInputFiles(backupPath);
  await Promise.all([
    page.waitForEvent('load'),
    page.getByRole('button', { name: 'Pulihkan sekarang', exact: true }).click(),
  ]);
  assert.equal((await state()).batches[0].name, 'Smoke batch');

  // Confirm that the same workers, preview, and local data remain usable after their first online use.
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
  await context.setOffline(true);
  await page.reload();
  await openMailing();
  await panel.locator('.smail-check-row').filter({ hasText: 'BCA Edited' }).getByRole('checkbox').check();
  await panel.locator('canvas[aria-label="PDF preview page"]').waitFor();
  await page.waitForFunction(() => document.querySelector('.smail-preview-viewport canvas')?.style.height);
  assert.deepEqual(pageErrors, []);
  console.log('Smart Mailing browser smoke passed (desktop, dark theme, mobile, PDF, AI mock, backup and offline).');
} finally {
  await browser.close();
}
