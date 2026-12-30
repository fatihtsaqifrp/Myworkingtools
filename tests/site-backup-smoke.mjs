import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright';

const url = process.env.SMOKE_URL ?? 'http://127.0.0.1:5173/';
const notesKey = 'fwt.quick-notes.v1';
const itineraryKey = 'fwt-itinerary-v1';
const browser = await chromium.launch();
const errors = [];

async function freshProfile() {
  const context = await browser.newContext({ acceptDownloads: true });
  const page = await context.newPage();
  page.setDefaultTimeout(12_000);
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  return page;
}

async function openTool(page, title) {
  await page.getByPlaceholder('Mau ngapain? Cari alat di sini...').fill(title);
  await page.getByRole('button').filter({ hasText: title }).first().click();
}

const stored = (page, key) => page.evaluate((name) => localStorage.getItem(name), key);

try {
  const source = await freshProfile();
  const target = await freshProfile();
  assert.equal(await stored(target, notesKey), null);
  assert.equal(await stored(target, itineraryKey), null);

  await openTool(source, 'Catatan Cepat');
  await source.getByRole('button', { name: 'Catatan baru', exact: true }).click();
  await source.getByLabel('Judul catatan').fill('Catatan uji sintetis');
  await source.getByLabel('Isi catatan Markdown').fill('Isi untuk uji pemulihan.');
  await source.getByText('Tersimpan di perangkat ini.').waitFor();
  await source.locator('.tool-back').click();
  await openTool(source, 'Itinerary Perjalanan');
  await source.getByRole('button', { name: 'Coba contoh Jogja' }).click();
  const notes = await stored(source, notesKey);
  const itinerary = await stored(source, itineraryKey);
  assert.equal(JSON.parse(notes).notes[0].body, 'Isi untuk uji pemulihan.');
  assert.equal(JSON.parse(itinerary)[0].stops.length, 4);

  await source.locator('.tool-back').click();
  await openTool(source, 'Backup lokal');
  const [download] = await Promise.all([
    source.waitForEvent('download'),
    source.getByRole('button', { name: 'Unduh backup ke laptop' }).click(),
  ]);
  const file = { name: download.suggestedFilename(), mimeType: 'application/json', buffer: await readFile(await download.path()) };
  await openTool(target, 'Backup lokal');
  const fileInput = target.getByLabel('Pulihkan dari file');
  const preview = target.getByRole('region', { name: 'Pratinjau pemulihan' });
  await fileInput.setInputFiles(file);
  await preview.getByText('Catatan Cepat', { exact: true }).waitFor();
  await preview.getByText('Itinerary Perjalanan', { exact: true }).waitFor();
  assert.equal(await stored(target, notesKey), null);
  assert.equal(await stored(target, itineraryKey), null);
  await preview.getByRole('button', { name: 'Batal' }).click();
  await preview.waitFor({ state: 'hidden' });
  assert.equal(await stored(target, notesKey), null);
  assert.equal(await stored(target, itineraryKey), null);

  await fileInput.setInputFiles(file);
  await Promise.all([
    target.waitForEvent('domcontentloaded'),
    preview.getByRole('button', { name: 'Pulihkan sekarang' }).click(),
  ]);
  assert.equal(await stored(target, notesKey), notes);
  assert.equal(await stored(target, itineraryKey), itinerary);
  await openTool(target, 'Itinerary Perjalanan');
  await target.getByText('Sarapan gudeg', { exact: true }).waitFor();
  await target.locator('.tool-back').click();
  await openTool(target, 'Backup lokal');
  await target.getByRole('button', { name: 'Pulihkan salinan' }).first().click();
  await preview.waitFor();
  await preview.getByRole('button', { name: 'Batal' }).click();

  await fileInput.setInputFiles({ name: 'rusak.json', mimeType: 'application/json', buffer: Buffer.from('{') });
  await target.getByRole('alert').filter({ hasText: 'Pilih file JSON yang diunduh dari Backup lokal.' }).waitFor();
  await preview.waitFor({ state: 'hidden' });
  assert.equal(await stored(target, notesKey), notes);
  assert.equal(await stored(target, itineraryKey), itinerary);
  assert.deepEqual(errors, []);
  console.log('Backup smoke passed: notes and itinerary restored in a clean profile, previews cancel safely, and invalid JSON preserves data.');
} finally {
  await browser.close();
}
