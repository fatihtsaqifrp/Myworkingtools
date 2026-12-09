import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import * as XLSX from 'xlsx';
import { PDFDocument, PDFDict, PDFName, PDFRawStream } from 'pdf-lib';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { parseWorkbook } from '../src/utils/smart-mailing/workbook.ts';
import { addressKey, binding, freshState, newAddress, verticalLogoTemplate } from '../src/utils/smart-mailing/model.ts';
import { bindLine, buildLayout, MM_TO_PT } from '../src/utils/smart-mailing/layout.ts';
import { generatePdf } from '../src/utils/smart-mailing/pdf.ts';
import { importAddresses, loadMailing, MAILING_KEY, migrateMailingState, updateMailing } from '../src/utils/smart-mailing/storage.ts';
import { exportAssets, importAssets } from '../src/utils/smart-mailing/asset-transfer.ts';
import { exportTemplateFile, importTemplateFile } from '../src/utils/smart-mailing/template-file.ts';
import { validateSiteBackupSnapshot } from '../src/utils/site-data-backup.ts';
import { groundedAddresses, searchPublicAddresses, validatePublicAddressQuery } from '../server/address-search.mjs';

const makeAddress = (companyName, role, fields = {}) => ({ ...newAddress(role), fields: { companyName, address: 'Jl. Mawar 10\nBlok A', ...fields } });
const bca = makeAddress('BCA', 'recipient');
const mandiri = makeAddress('Mandiri', 'recipient');
const sender = makeAddress('Sender Example', 'sender');
const settings = freshState().settings;
const templates = freshState().templates;
const date = '2026-12-09T10:00:00.000Z';
const job = (mode = 'paired', shipments = [{ recipient: bca, sender, copies: 3, senderCopies: 5, group: '' }], extra = {}) => ({
  paper: settings.paper, template: templates[0], mode, shipments, date, ...extra,
});

function makeWorkbook(sheets) {
  const workbook = XLSX.utils.book_new();
  for (const [name, rows, merges] of sheets) {
    const sheet = XLSX.utils.aoa_to_sheet(rows);
    if (merges) sheet['!merges'] = merges.map(XLSX.utils.decode_range);
    XLSX.utils.book_append_sheet(workbook, sheet, name);
  }
  return XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });
}

test('scans all sheets and columns, including merged cells, tabs, inline markers, multiline addresses and orphans', () => {
  const result = parseWorkbook(makeWorkbook([
    ['SideBySide', [
      ['Orphan note', ' KEPADA   YTH. :  BCA', null, 'Yth.'],
      [null, 'Gedung Satu\nJl. Mawar 10  ', null, 'BCA'],
      [null, '', null, 'Gedung Satu\nJl. Mawar 10  '],
      [null, 'UP:Ibu Putri', null, 'UP:Ibu Putri'],
      [null, 'Dari:', null, 'DARI. Sender Example'],
      [null, 'Sender Example', null, 'Unit Bisnis Jabar 4'],
      [null, 'Unit Bisnis Jabar 4', null, 'Jl. Kenanga 20'],
      [null, 'Jl. Kenanga 20', null, 'Telp. 021 999 999'],
      [null, 'Telp. 021 888 888'],
    ], ['B2:C2']],
    ['Next', [['KEPADA YTH : BCA'], ['Cabang Bogor'], ['Jl. Mawar 10'], ['Yth.'], ['Dari: Sender Example'], ['Jl. Kenanga 20']]],
  ]), 'fixture.xlsx');
  assert.equal(result.report.found, 7);
  assert.equal(result.report.processed, 6);
  assert.equal(result.report.duplicates, 1);
  assert.deepEqual(result.report.review.map((item) => item.reason).sort(), ['missing-company', 'unmarked-content']);
  assert.equal(result.addresses.length, 5);
  const original = result.addresses.find((address) => address.fields.attention === 'Ibu Putri');
  assert.equal(original.fields.address, 'Gedung Satu\nJl. Mawar 10  ');
  assert.equal(original.fields.pic, 'Ibu Putri');
  assert.match(original.sources[0].cells, /B2:C2/);
  assert.match(original.sources[0].raw, /UP:Ibu Putri/);
  const others = result.addresses.filter((address) => address.roles.includes('sender'));
  assert.equal(others.length, 3);
  assert.notEqual(addressKey(others[0]), addressKey(others[1]));
});

test('imports CSV headers including role, favorite, and verification', () => {
  const csv = 'companyName,address,roles,favorite,verification,postalCode\r\nExample,"Jl. Uji\r\nLantai 2","sender, recipient",true,verified,01234';
  const result = parseWorkbook(new TextEncoder().encode(csv), 'sample.csv');
  assert.deepEqual(result.addresses[0].roles, ['sender', 'recipient']);
  assert.equal(result.addresses[0].verification, 'verified');
  assert.equal(result.addresses[0].favorite, true);
  assert.equal(result.addresses[0].fields.postalCode, '01234');
});

test('seed import is idempotent and preserves edits and deletions across versions', () => {
  const file = { version: 1, seedVersion: 'v1', addresses: [bca, mandiri] };
  const initial = importAddresses(freshState(), file);
  assert.equal(initial.addresses.length, 2);
  initial.addresses = [{ ...initial.addresses[0], fields: { companyName: 'BCA edited' } }];
  assert.equal(importAddresses(initial, file), initial);
  const upgraded = importAddresses(initial, { ...file, seedVersion: 'v2', addresses: [...file.addresses, sender] });
  assert.deepEqual(upgraded.addresses.map((address) => address.fields.companyName), ['BCA edited', 'Sender Example']);
  assert.deepEqual(upgraded.seedVersions, ['v1', 'v2']);
});

test('workspace migration and storage preserve edits and leave malformed data intact', () => {
  let raw = null;
  const storage = { getItem: () => raw, setItem: (key, value) => { assert.equal(key, MAILING_KEY); raw = value; } };
  updateMailing(storage, (current) => ({ ...current, templates: [{ ...current.templates[0], width: 189 }] }));
  assert.equal(loadMailing(storage).templates[0].width, 189);
  assert.throws(() => migrateMailingState({ version: 2 }), /unsupported/i);
  raw = '[broken';
  assert.throws(() => updateMailing(storage, () => freshState()), SyntaxError);
  assert.equal(raw, '[broken');
});

test('paired quantities and independent quantities count both sides', () => {
  assert.deepEqual([buildLayout(job()).letters, buildLayout(job()).boxes], [3, 6]);
  const multi = job('paired', [...job().shipments, { sender, recipient: mandiri, copies: 2, senderCopies: 1, group: '' }]);
  assert.deepEqual([buildLayout(multi).letters, buildLayout(multi).boxes, buildLayout(multi).pages.length], [5, 10, 2]);
  assert.equal(buildLayout(job('sender')).boxes, 5);
  assert.equal(buildLayout(job('recipient')).boxes, 3);
  const independent = buildLayout(job('independent'));
  assert.equal(independent.boxes, 8);
  assert.equal(independent.pages[1].elements.filter((item) => item.element.kind === 'sender').length, 1);
});

test('batch and duplex preserve matching order and position on custom paper, including partial first sheet', () => {
  const shipment = { ...job().shipments[0], copies: 106, senderCopies: 106 };
  const duplex = job('duplex', [shipment], {
    template: templates.find((entry) => entry.id === 'duplex'),
    paper: { ...settings.paper, size: 'Custom', width: 214, height: 247, startRow: 2, startColumn: 2 },
  });
  const long = buildLayout(duplex);
  assert.equal(long.boxes, 212);
  assert.equal(long.sheets * 2, long.pages.length);
  assert.ok(long.pages.length > 24);
  assert.deepEqual(long.errors, []);
  for (let index = 0; index < long.pages.length; index += 2) {
    const [front, back] = long.pages.slice(index, index + 2);
    assert.equal(front.face, 'front');
    assert.equal(back.face, 'back');
    assert.deepEqual(front.elements.map(({ item }) => item.sequence), back.elements.map(({ item }) => item.sequence));
    assert.equal(front.elements[0].x + back.elements[0].x + 92, 214);
  }
  const short = buildLayout({ ...duplex, paper: { ...duplex.paper, duplex: 'short', order: 'columns' } });
  assert.equal(short.pages[0].elements[0].y + short.pages[1].elements[0].y + 56, 247);
  const separate = buildLayout({ ...duplex, mode: 'separate' });
  const half = separate.pages.findIndex((page) => page.elements[0].element.kind === 'sender');
  assert.ok(half > 0);
  assert.ok(separate.pages.slice(half).every((page) => page.elements.every(({ element }) => element.kind === 'sender')));
});

test('reports overlapping and out-of-slot elements and keeps groups in distinct runs', () => {
  const normal = templates[0];
  const overlap = { ...normal, elements: [normal.elements[0], { ...normal.elements[1], x: 50 }] };
  assert.ok(buildLayout(job('paired', undefined, { template: overlap })).warnings.includes('overlap'));
  const outside = { ...normal, elements: [normal.elements[0], { ...normal.elements[1], x: 110 }] };
  assert.ok(buildLayout(job('paired', undefined, { template: outside })).errors.includes('outside-slot'));
  const grouped = job('grouped', [
    { ...job().shipments[0], copies: 1, group: 'A' },
    { ...job().shipments[0], copies: 1, group: 'B' },
    { ...job().shipments[0], copies: 1, group: 'A' },
  ]);
  assert.deepEqual(buildLayout(grouped).pages.map(({ group }) => group), ['A', 'B']);
});

test('bindings omit empty fields and preserve multiline text with explicit fallback', () => {
  const snapshot = job();
  const item = buildLayout(snapshot).pages[0].elements[0].item;
  assert.equal(bindLine(binding('{{recipient.phone}}', { prefix: 'Telp: ' }), snapshot, item), '');
  assert.equal(bindLine(binding('{{recipient.phone}}', { prefix: 'Telp: ', fallback: 'switchboard' }), snapshot, item), 'Telp: switchboard');
  assert.equal(bindLine(binding('{{recipient.address}}'), snapshot, item), 'Jl. Mawar 10\nBlok A');
  assert.equal(bindLine(binding('{{recipient.address}}', { preserveLines: false }), snapshot, item), 'Jl. Mawar 10 Blok A');
});

test('PDF is selectable, uses physical paper dimensions and distinct fonts, and retains snapshots', async () => {
  const template = structuredClone(templates[0]);
  template.elements[1].style.family = 'Courier New';
  const snapshot = job('paired', undefined, {
    template, paper: { ...settings.paper, size: 'Custom', width: 211, height: 166 }, english: false,
  });
  const old = structuredClone(snapshot);
  snapshot.shipments = [{ ...snapshot.shipments[0], recipient: { ...bca, fields: { ...bca.fields, companyName: 'Changed Master' } } }];
  const result = await generatePdf(old);
  assert.deepEqual(result.errors, []);
  assert.ok(result.warnings.includes('font:Courier New → Courier'));
  const doc = await PDFDocument.load(result.bytes);
  assert.equal(doc.getPageCount(), 2);
  assert.ok(Math.abs(doc.getPages()[0].getWidth() - 211 * MM_TO_PT) < 0.001);
  assert.ok(Math.abs(doc.getPages()[0].getHeight() - 166 * MM_TO_PT) < 0.001);
  const task = getDocument({ data: result.bytes.slice(), useSystemFonts: true });
  try {
    const pdf = await task.promise;
    const content = await (await pdf.getPage(1)).getTextContent();
    assert.ok(content.items.some((item) => item.str === 'BCA'));
    assert.ok(content.items.some((item) => item.str === 'Kepada Yth.'));
    assert.ok(content.items.some((item) => item.str === 'Sender Example'));
    assert.equal(content.items.some((item) => /Changed Master|Telp:/.test(item.str ?? '')), false);
    const recipientText = content.items.find((item) => item.str === 'BCA');
    const senderText = content.items.find((item) => item.str === 'Sender Example');
    assert.notEqual(recipientText.fontName, senderText.fontName);
  } finally { await task.destroy(); }
});

test('overflow blocks printing instead of silently clipping a long address', async () => {
  const recipient = makeAddress('Long Address', 'recipient', { address: 'Alamat sangat panjang '.repeat(350) });
  const result = await generatePdf(job('paired', [{ ...job().shipments[0], recipient, copies: 1 }]));
  assert.ok(result.errors.includes('overflow:1:recipient'));
});

const fontFile = [
  process.env.SMART_MAILING_TEST_FONT,
  '/System/Library/Fonts/Supplemental/Arial.ttf',
  '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',
].find((path) => path && existsSync(path));
test('embeds an uploaded TTF and round-trips binary backup', { skip: !fontFile }, async () => {
  const metadata = { id: 'test-font', name: 'Test font', format: 'ttf' };
  const buffer = Uint8Array.from(readFileSync(fontFile));
  const files = { [metadata.id]: { metadata, bytes: buffer.buffer } };
  const assetBackup = exportAssets(files);
  const state = { ...freshState(), assets: [metadata] };
  const backup = { version: 1, createdAt: date, data: {
    localStorage: { [MAILING_KEY]: JSON.stringify(state) }, finance: null, research: null, smartMailingAssets: assetBackup,
  } };
  const imported = importAssets(validateSiteBackupSnapshot(backup).data.smartMailingAssets);
  assert.deepEqual(new Uint8Array(imported[metadata.id].bytes), buffer);
  assert.throws(() => validateSiteBackupSnapshot({ ...backup, data: { ...backup.data, smartMailingAssets: [] } }), /Smart Mailing/);
  const template = structuredClone(templates[0]);
  template.style.family = 'asset:test-font';
  const result = await generatePdf(job('paired', undefined, { template }), imported);
  assert.deepEqual(result.errors, []);
  const pdf = await PDFDocument.load(result.bytes);
  assert.equal(pdf.getPageCount(), 1);
  assert.ok(pdf.context.enumerateIndirectObjects().some(([, item]) => item instanceof PDFDict && item.has(PDFName.of('FontFile2'))));
});


test('uses the licensed Unicode fallback without rewriting the original address', async () => {
  const value = makeAddress('Unicode QA', 'recipient', { address: 'Jl. Mawar 10 АЗ' });
  const snapshot = job('paired', [{ ...job().shipments[0], recipient: value, copies: 1 }]);
  const result = await generatePdf(snapshot, {}, {
    loadUnicodeFont: async () => Uint8Array.from(readFileSync(new URL('../public/fonts/smart-mailing/NotoSans-Regular.ttf', import.meta.url))).buffer,
  });
  assert.deepEqual(result.errors, []);
  assert.ok(result.warnings.includes('font:Arial → Noto Sans'));
  const task = getDocument({ data: result.bytes.slice(), useSystemFonts: true });
  try {
    const page = await (await task.promise).getPage(1);
    const text = (await page.getTextContent()).items.map(({ str }) => str).join(' ');
    assert.match(text, /Jl\. Mawar 10 АЗ/);
  } finally { await task.destroy(); }
});

test('validates public AI query consent, grounded address spans and provider errors', async () => {
  const record = { companyName: 'Example', branch: null, address: 'Jl. Liburan 35', city: 'Bogor', province: null, postalCode: null, phone: null };
  const one = JSON.stringify(record);
  const two = JSON.stringify({ ...record, companyName: 'Unsupported' });
  const payload = { candidates: [{
    content: { parts: [{ text: one + '\n' + two }] },
    groundingMetadata: {
      groundingSupports: [{ segment: { startIndex: 0, endIndex: Buffer.byteLength(one) }, groundingChunkIndices: [0] }],
      groundingChunks: [{ web: { uri: 'https://example.com/contact', title: 'Official' } }],
    },
  }] };
  assert.equal(validatePublicAddressQuery({ query: 'Example Bogor', consent: true }), true);
  assert.equal(validatePublicAddressQuery({ query: 'Example Bogor', consent: true, addresses: [bca] }), false);
  assert.equal(validatePublicAddressQuery({ query: 'Example test@example.com', consent: true }), false);
  assert.equal(groundedAddresses(payload, date).results.length, 1);
  assert.equal(groundedAddresses(payload, date).results[0].sources[0].url, 'https://example.com/contact');
  const call = (fetch) => searchPublicAddresses('Example Bogor', 'test-key', 'test-model', new AbortController().signal, fetch);
  assert.equal((await call(async () => new Response('', { status: 429 }))).status, 429);
  assert.equal((await call(async () => { throw new DOMException('timeout', 'TimeoutError'); })).status, 504);
  const found = await call(async (_url, request) => {
    const body = JSON.parse(request.body);
    assert.deepEqual(body.tools, [{ googleSearch: {} }]);
    assert.match(body.contents[0].parts[0].text, /Example Bogor/);
    return Response.json(payload);
  });
  assert.equal(found.body.results.length, 1);
});


test('vertical template prints recipient above sender and allows an empty logo slot', async () => {
  const template = verticalLogoTemplate();
  const layout = buildLayout(job('paired', undefined, { template }));
  assert.deepEqual(layout.errors, []);
  assert.equal(layout.pages.length, 1);
  assert.equal(layout.boxes, 6);
  assert.equal(layout.pages[0].elements.some(({ element }) => element.kind === 'logo'), false);
  const [recipient, sender] = layout.pages[0].elements;
  assert.equal(recipient.element.kind, 'recipient');
  assert.equal(sender.element.kind, 'sender');
  assert.ok(recipient.y + recipient.element.height < sender.y);
  assert.deepEqual((await generatePdf(job('paired', undefined, { template }))).errors, []);
});

test('template JSON round-trips the linked logo and references a new ID', async () => {
  const template = verticalLogoTemplate();
  template.elements.find(({ kind }) => kind === 'logo').assetId = 'local-logo';
  const bytes = Uint8Array.from(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAACklEQVR4nGMAAQAABQABDQottAAAAABJRU5ErkJggg==', 'base64'));
  const logo = { metadata: { id: 'local-logo', name: 'qa.png', format: 'png' }, bytes: bytes.buffer };
  assert.throws(() => exportTemplateFile(template), /logo or font is unavailable/);
  const packed = exportTemplateFile(template, { 'local-logo': logo, 'other-logo': { ...logo } });
  assert.equal(packed.assets.length, 1);
  const imported = importTemplateFile(JSON.parse(JSON.stringify(packed)));
  const logoId = imported.template.elements.find(({ kind }) => kind === 'logo').assetId;
  assert.notEqual(logoId, 'local-logo');
  assert.deepEqual(new Uint8Array(imported.assets[logoId].bytes), bytes);
  const legacy = importTemplateFile({ version: 1, template });
  assert.equal(legacy.template.elements.find(({ kind }) => kind === 'logo').assetId, 'local-logo');
  const output = await generatePdf(job('paired', undefined, { template: imported.template }), imported.assets);
  assert.deepEqual(output.errors, []);
  const pdf = await PDFDocument.load(output.bytes);
  assert.ok(pdf.context.enumerateIndirectObjects().some(([, item]) =>
    item instanceof PDFRawStream && item.dict.get(PDFName.of('Subtype')) === PDFName.of('Image')));
});
