import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import { Document, Packer, Paragraph, SectionType, Table, TableCell, TableRow, WidthType } from 'docx';
import { PDFDocument } from 'pdf-lib';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { freshState, newAddress } from '../src/utils/smart-mailing/model.ts';
import JSZip from 'jszip';
import * as XLSX from 'xlsx';

const workbook = XLSX.utils.book_new();
const worksheet = XLSX.utils.aoa_to_sheet([
  ['Rekap Billing'],
  ['Debitur', 'Nomor Invoice', 'Total Invoice', 'Tanggal Invoice', 'Nama Klinik', 'BULAN LAYANAN', 'TAHUN PELAYANAN', 'Cost Center', 'Jatuh Tempo', 'Jumlah Pasien', 'Pajak', 'Uraian Pembayaran'],
  ['PT Contoh Satu', 'INV/2026/01', 420000, null, 'Klinik QA', 'Desember', 2026, 'QA-001', null, 10, 46200],
  ['PT Contoh Dua', 'INV/2026/02', 95000.5, new Date('2026-12-16T00:00:00Z'), 'Klinik QA', null, null, 'QA-002', new Date('2027-01-16T00:00:00Z'), 3, 10000, 'Paket MCU karyawan shift malam'],
  ['PT Tanpa Nominal', 'INV/2026/03'],
  ['PT Ganda', 'INV/2026/04', 500],
  ['PT Ganda Lagi', 'INV/2026/04', 500],
  ['PT Contoh Tiga', 'INV/2026/05', 110000, null, 'KLINIK KF.0007 - JUANDA'],
]);
worksheet.C3 = { t: 'n', v: 420000, f: '210000*2' };
XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet([['Petunjuk']]), 'Info');
XLSX.utils.book_append_sheet(workbook, worksheet, 'Penagihan');
XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet([
  ['Debitur', 'Nomor Invoice', 'Total Invoice'],
  ['PT Cabang Lain', 'INV/2026/99', 125000],
]), 'Cabang Lain');
const original = XLSX.write(workbook, { bookType: 'xlsx', type: 'buffer' });

const chromiumPath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH;
const browser = await chromium.launch({ headless: true, ...(chromiumPath ? { executablePath: chromiumPath } : {}) });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const issuer = newAddress('sender');
  issuer.fields = { companyName: 'Penerbit Master QA', address: 'Jl. Sumber Master 12', city: 'Bogor' };
  const recipient = newAddress('recipient');
  recipient.fields = { companyName: 'Nama Resmi QA', alias: 'PT Contoh Satu', address: 'Jl. Penerima Master 19' };
  const issuerTwo = newAddress('sender');
  issuerTwo.fields = { companyName: 'Penerbit Cost Center QA', address: 'Jl. Cost Center 7', city: 'Depok' };
  const collector = newAddress('sender');
  collector.fields = { companyName: 'Tim Piutang QA', pic: 'Petugas Piutang Satu', email: 'ar1@example.test', phone: '08100000001' };
  const collectorTwo = newAddress('sender');
  collectorTwo.fields = { companyName: 'Tim Piutang Kedua QA', pic: 'Petugas Piutang Dua', email: 'ar2@example.test', phone: '08100000002' };
  const juanda = newAddress('sender');
  juanda.fields = { companyName: 'KLINIK KF.0007 - JUANDA', alias: 'KF.0007', address: 'Jl. Juanda QA 30', city: 'Bogor' };
  const unnamedCode = newAddress('sender');
  unnamedCode.fields = { companyName: 'KLINIK QA TANPA KODE', address: 'Jl. Klinik QA 2' };
  const registered = newAddress('sender');
  registered.fields = { companyName: 'KLINIK KF.0100 - QA', address: 'Jl. Klinik QA 1' };
  const ambiguousFirst = newAddress('sender');
  ambiguousFirst.fields = { companyName: 'KLINIK KF.0200 - QA SATU', address: 'Jl. QA 3' };
  const ambiguousSecond = newAddress('sender');
  ambiguousSecond.fields = { companyName: 'KLINIK KF.0200 - QA DUA', address: 'Jl. QA 4' };
  const mailing = freshState();
  mailing.addresses = [issuer, recipient, issuerTwo, collector, collectorTwo, juanda];
  mailing.settings.defaultSenderId = issuer.id;
  await page.addInitScript((data) => {
    localStorage.setItem('fwt-language', 'id');
    const key = 'smart-mailing:v1:workspace';
    if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(data));
    const open = window.open.bind(window);
    window.open = (...args) => {
      const tab = open(...args);
      if (tab) tab.print = () => { tab.document.body.dataset.printRequested = 'true'; };
      return tab;
    };
  }, mailing);
  await page.goto(process.env.SMOKE_URL ?? 'http://127.0.0.1:5173/');
  await page.locator('input[type="search"]').first().fill('Smart Mailing');
  await page.evaluate(({ sender, handler }) => new Promise((resolve, reject) => {
    const db = indexedDB.open('smart-mailing-billing-master', 1);
    db.onupgradeneeded = () => db.result.createObjectStore('master');
    db.onerror = () => reject(db.error);
    db.onsuccess = () => {
      const transaction = db.result.transaction('master', 'readwrite');
      transaction.objectStore('master').put({
        centers: {
          'QA-001': { code: 'QA-001', issuerId: sender, collectorId: handler, termDays: 12, bank: 'Rekening lama QA' },
          'KF.0100': { code: 'KF.0100', issuerId: sender, collectorId: handler, termDays: 14, bank: 'Rekening terdaftar QA' },
        },
        templates: [],
        chosen: {},
      }, 'library');
      transaction.oncomplete = () => { db.result.close(); resolve(); };
      transaction.onabort = () => { db.result.close(); reject(transaction.error); };
    };
  }), { sender: issuer.id, handler: collector.id });
  await page.getByRole('button').filter({ hasText: 'Smart Mailing' }).first().click();
  await page.getByRole('button', { name: 'Buku alamat', exact: true }).click();
  await page.getByRole('button', { name: 'Cost center', exact: true }).click();
  await page.getByRole('button', { name: 'Edit QA-001', exact: true }).click();
  assert.equal(await page.getByRole('textbox', { name: /^Rekening penagihan/ }).inputValue(), 'Rekening lama QA');
  await page.getByText('Impor cost center dari JSON', { exact: true }).click();
  const costCenterFile = {
    name: 'klinik.json', mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({
      version: 1, seedVersion: 'klinik-qa',
      addresses: [juanda, unnamedCode, registered, ambiguousFirst, ambiguousSecond, recipient],
    })),
  };
  const importCenters = async (result) => {
    await page.getByLabel('File JSON cost center').setInputFiles(costCenterFile);
    await page.getByRole('button', { name: 'Terapkan impor cost center', exact: true }).click();
    await page.getByText(result, { exact: false }).waitFor();
  };
  await importCenters('2 cost center ditambahkan. 1 sudah ada. 1 kode atau alamat ambigu dilewati.');
  await importCenters('0 cost center ditambahkan. 3 sudah ada. 1 kode atau alamat ambigu dilewati.');
  const importedCenters = await page.evaluate(() => JSON.parse(localStorage.getItem('smart-mailing:v1:workspace')));
  assert.equal(importedCenters.costCenters['KF.0007'].issuerId, juanda.id);
  assert.equal(importedCenters.costCenters['KF.0100'].bank, 'Rekening terdaftar QA');
  assert.equal(importedCenters.costCenters['KF.0200'], undefined);
  assert.equal(importedCenters.addresses.length, mailing.addresses.length + 1);
  await page.getByRole('button', { name: 'Billing & tanda terima', exact: true }).click();

  const upload = page.getByLabel('Kertas kerja Excel (.xlsx)');
  const date = page.getByLabel(/Tanggal untuk baris/);
  const invoice = page.getByLabel('Invoice untuk pratinjau');
  const file = (name, buffer) => ({ name, buffer, mimeType: 'application/octet-stream' });
  const preview = async () => {
    await page.locator('.smail-billing-preview[aria-busy="false"] section.billing-document').first().waitFor();
  };
  const archive = async (name) => {
    const download = page.waitForEvent('download');
    await page.getByRole('button', { name, exact: true }).click();
    return JSZip.loadAsync(await readFile(await (await download).path()));
  };
  const wordZip = async (zip, path) => JSZip.loadAsync(await zip.file(path).async('uint8array'));
  const assertMarks = async (word, count) => {
    const xml = await word.file('word/document.xml').async('string');
    assert.equal((xml.match(/<wp:inline/g) ?? []).length, count);
    if (count) {
      const rels = await word.file('word/_rels/document.xml.rels').async('string');
      const embeds = [...xml.matchAll(/r:embed="([^"]+)"/g)];
      assert.equal(embeds.length, count);
      for (const [, id] of embeds) {
        const name = id.slice('rIdBilling'.length);
        assert.ok(rels.includes(id));
        assert.ok(word.file(`word/media/billing-${name}.png`));
      }
    }
    return xml;
  };

  assert.match(await date.inputValue(), /^\d{4}-\d{2}-\d{2}$/);
  await upload.setInputFiles(file('billing.xlsx', original));
  await invoice.locator('option').nth(1).waitFor({ state: 'attached' });
  assert.equal(await invoice.locator('option').count(), 3);
  assert.equal(await page.getByRole('combobox', { name: /^Alamat penerbit/ }).inputValue(), issuer.id);
  await page.getByText('5, 6, 7', { exact: false }).waitFor();
  await page.getByText('Unduh kertas kerja dari Cost Center', { exact: true }).click();
  const downloadTemplate = page.getByRole('button', { name: 'Unduh template Excel', exact: true });
  assert.ok(await downloadTemplate.isDisabled());
  await page.getByRole('combobox', { name: 'Cost Center untuk kertas kerja' }).selectOption('KF.0007');
  const excelDownload = page.waitForEvent('download');
  await downloadTemplate.click();
  const seedBook = XLSX.read(await readFile(await (await excelDownload).path()));
  const seedSheet = seedBook.Sheets.Penagihan;
  assert.deepEqual(XLSX.utils.sheet_to_json(seedSheet, { header: 1 })[0], [
    'Cost Center', 'Nama Klinik', 'Debitur', 'Nomor Invoice', 'Jumlah Pasien', 'Total Invoice',
    'Bulan Layanan', 'Tahun Pelayanan', 'Pajak', 'Uraian Pembayaran', 'Tanggal Invoice', 'Jatuh Tempo',
  ]);
  assert.equal(seedSheet.A2.v, 'KF.0007');
  assert.equal(seedSheet.B2.v, 'KLINIK KF.0007 - JUANDA');
  assert.equal(seedSheet.B101.v, seedSheet.B2.v);
  assert.equal(seedSheet.C2, undefined);
  const openMaster = () => page.getByRole('button', { name: 'Kelola Buku Alamat', exact: true }).click();
  const backToBilling = () => page.getByRole('button', { name: 'Kembali ke Billing', exact: true }).click();
  await openMaster();
  assert.equal(await page.getByLabel(/^Kode atau nama cost center/).inputValue(), 'QA-001');
  const issuerSelect = page.getByRole('combobox', { name: /^Penerbit untuk cost center/ });
  const collectorSelect = page.getByRole('combobox', { name: /^Kontak penagihan untuk cost center/ });
  const days = page.getByLabel(/^Termin/);
  async function saveCenter(sender, handler, term, account, clinic) {
    await page.getByRole('textbox', { name: 'Nama Klinik', exact: true }).fill(clinic);
    await issuerSelect.selectOption(sender);
    await collectorSelect.selectOption(handler);
    await days.fill(term);
    await page.getByRole('textbox', { name: /^Rekening penagihan/ }).fill(account);
    await page.getByRole('button', { name: 'Simpan cost center', exact: true }).click();
    await page.getByText('Master cost center tersimpan.', { exact: true }).waitFor();
  }
  await saveCenter(issuer.id, collector.id, '14', 'Rekening QA 001', 'Klinik Uji Satu');
  await backToBilling();
  await invoice.selectOption('1');
  await openMaster();
  assert.equal(await page.getByLabel(/^Kode atau nama cost center/).inputValue(), 'QA-002');
  await saveCenter(issuerTwo.id, collectorTwo.id, '7', 'Rekening QA 002', 'Klinik Uji Dua');
  assert.equal(await page.evaluate(() =>
    JSON.parse(localStorage.getItem('smart-mailing:v1:workspace')).costCenters['QA-002'].termDays), 7);
  await backToBilling();
  await invoice.selectOption('0');
  await date.fill('2027-01-05');
  await preview();
  const selection = page.getByRole('combobox', { name: /^Invoice untuk diproses/ });
  await selection.selectOption('current');
  const single = await archive('Unduh ZIP dan Excel');
  const signedLater = await wordZip(single, '001_INV-2026-01/kwitansi.docx');
  const receipt = await assertMarks(signedLater, 0);
  assert.match(receipt, /PT Contoh Satu/);
  assert.match(receipt, /Desember 2026/);
  assert.match(receipt, /5 Januari 2027/);
  assert.match(receipt, /Rp 420\.000/);
  assert.match(receipt, /Jl\. Sumber Master 12/);
  const acknowledgment = await wordZip(single, '001_INV-2026-01/tanda-terima.docx');
  assert.match(await acknowledgment.file('word/document.xml').async('string'), /Jl\. Penerima Master 19/);
  assert.match(receipt, /Pemeriksaan – Desember 2026/);
  const descriptionDefault = page.getByRole('textbox', { name: /^Uraian pembayaran default/ });
  await descriptionDefault.fill('Biaya layanan laboratorium');
  const documentPreview = page.locator('.smail-billing-preview[aria-busy="false"]');
  await documentPreview.getByText('Untuk pembayaran: Biaya layanan laboratorium', { exact: true }).waitFor();
  await invoice.selectOption('1');
  await documentPreview.getByText('Untuk pembayaran: Paket MCU karyawan shift malam', { exact: true }).waitFor();
  await descriptionDefault.fill('');
  await invoice.selectOption('2');
  await page.getByText('Outlet dari Excel — KLINIK KF.0007 - JUANDA', { exact: true }).waitFor();
  await page.getByText('Alamat penerbit — KLINIK KF.0007 - JUANDA', { exact: true }).waitFor();
  await invoice.selectOption('0');
  await page.getByText('Template, stempel, dan pengaturan lain', { exact: true }).click();

  const markedImage = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 120;
    canvas.height = 60;
    const ctx = canvas.getContext('2d');
    ctx.strokeStyle = 'navy';
    ctx.lineWidth = 4;
    ctx.strokeRect(5, 5, 110, 50);
    return canvas.toDataURL('image/png').split(',')[1];
  });
  const image = Buffer.from(markedImage, 'base64');
  await page.getByLabel('Stempel (PNG/JPG)').setInputFiles(file('stamp.png', image));
  await page.getByText('stamp.png', { exact: true }).waitFor();
  await page.getByLabel('Tanda tangan (PNG/JPG)').setInputFiles(file('signature.png', image));
  await page.getByText('signature.png', { exact: true }).waitFor();
  await selection.selectOption('all');
  const batch = await archive('Unduh ZIP dan Excel');
  assert.equal(Object.keys(batch.files).filter((name) => name.endsWith('.docx')).length, 9);
  for (const path of Object.keys(batch.files).filter((name) => name.endsWith('.docx'))) {
    const text = await assertMarks(await wordZip(batch, path), 2);
    if (path.startsWith('002')) {
      assert.match(text, /16 Desember 2026/);
      assert.match(text, /Rp 95\.000,50/);
    }
  }
  const firstBill = await wordZip(batch, '001_INV-2026-01/billing.docx');
  const firstBillText = await firstBill.file('word/document.xml').async('string');
  assert.match(firstBillText, /Petugas Piutang Satu/);
  assert.match(firstBillText, /ar1@example\.test/);
  assert.match(firstBillText, /Rekening QA 001/);
  assert.match(firstBillText, /19 Januari 2027/);
  assert.match(firstBillText, /Rp 46\.200/);
  const secondBill = await wordZip(batch, '002_INV-2026-02/billing.docx');
  const secondBillText = await secondBill.file('word/document.xml').async('string');
  assert.match(secondBillText, /Petugas Piutang Dua/);
  assert.match(secondBillText, /ar2@example\.test/);
  assert.match(secondBillText, /Rekening QA 002/);
  assert.match(secondBillText, /Jl\. Cost Center 7/);
  assert.match(secondBillText, /Paket MCU karyawan shift malam/);
  assert.match(secondBillText, /Jatuh tempo: 16 Januari 2027/);
  assert.doesNotMatch(secondBillText, /Petugas Piutang Satu/);
  const sheetBytes = await batch.file('kertas-kerja-bertanggal.xlsx').async('uint8array');
  const dated = XLSX.read(sheetBytes, { cellDates: true });
  assert.deepEqual(dated.SheetNames, ['Info', 'Penagihan', 'Cabang Lain']);
  assert.equal(dated.Sheets.Penagihan.C3.f, '210000*2');
  assert.equal(dated.Sheets.Penagihan.D3.v.toISOString().slice(0, 10), '2027-01-05');
  assert.equal(dated.Sheets.Penagihan.D4.v.toISOString().slice(0, 10), '2026-12-16');
  assert.equal(dated.Sheets.Penagihan.D6, undefined);
  const originalZip = await JSZip.loadAsync(original);
  const datedZip = await JSZip.loadAsync(sheetBytes);
  assert.equal(await datedZip.file('xl/worksheets/sheet1.xml').async('string'), await originalZip.file('xl/worksheets/sheet1.xml').async('string'));

  const templateInput = page.getByLabel('Template Kwitansi (.docx)', { exact: true });
  const template = async (paragraphs) => Packer.toBuffer(new Document({
    sections: [{ children: paragraphs.map((text) => new Paragraph(text)) }],
  }));
  await templateInput.setInputFiles(file('statis.docx', await template(['Contoh statis'])));
  await page.getByRole('alert').filter({ hasText: 'Lengkapi tag template Word' }).waitFor();
  await templateInput.setInputFiles(file('custom.docx', await template([
    'Layout QA {Debitur}', '{NomorInvoice}', '{Jumlah}', '{Tanggal}', '{@Bubuhan}',
  ])));
  await page.setViewportSize({ width: 390, height: 800 });
  await preview();
  await selection.selectOption('current');
  const custom = await archive('Unduh ZIP dan Excel');
  assert.match(await assertMarks(await wordZip(custom, '001_INV-2026-01/kwitansi.docx'), 2), /Layout QA/);
  const wide = await Packer.toBuffer(new Document({
    sections: [{ children: [new Table({
      width: { size: 14300, type: WidthType.DXA },
      columnWidths: [7900, 6400],
      rows: [new TableRow({ children: [
        new TableCell({ children: [new Paragraph('{Debitur}'), new Paragraph('{Jumlah}')] }),
        new TableCell({ children: [
          new Paragraph('{NomorInvoice}'),
          new Paragraph('{Tanggal}'),
          new Paragraph('{@Bubuhan}'),
          new Paragraph({ text: 'Nama Penandatangan Dokumen Contoh untuk Cetak', indent: { left: 2100, right: 2200 } }),
        ] }),
      ] })],
    })] }],
  }));
  const continuous = await Packer.toBuffer(new Document({
    sections: [
      { children: [new Paragraph('{Debitur}'), new Paragraph('{NomorInvoice}'), new Paragraph('{Tanggal}'), new Paragraph('{Jumlah}'), new Paragraph('{@Bubuhan}')] },
      { properties: { type: SectionType.CONTINUOUS }, children: [new Paragraph('Catatan pengembalian QA')] },
    ],
  }));
  await templateInput.setInputFiles(file('lebar.docx', wide));
  await page.getByLabel('Template Tanda terima (.docx)', { exact: true }).setInputFiles(file('kontinu.docx', continuous));
  await selection.selectOption('all');
  async function pdfPages(buttonName, expectedCount, { width = 595.28, height = 841.89, twoUp, cutLine } = {}) {
    const popupEvent = page.waitForEvent('popup');
    await page.getByRole('button', { name: buttonName, exact: true }).click();
    const popup = await popupEvent;
    await popup.waitForFunction(() => document.querySelector('header button')?.disabled === false);
    assert.equal(await popup.locator('.billing-print-sheet').count(), expectedCount);
    assert.equal(await popup.locator('body[data-print-requested]').count(), 0);
    if (twoUp !== undefined) assert.equal(await popup.locator('.billing-print-sheet[data-receipts]').count(), twoUp);
    if (cutLine !== undefined) assert.equal(await popup.locator('.billing-print-sheet[data-cut-line]').count(), cutLine);
    await popup.getByRole('button', { name: 'Cetak / Simpan PDF', exact: true }).click();
    await popup.locator('body[data-print-requested="true"]').waitFor();
    const bytes = await popup.pdf({ preferCSSPageSize: true, printBackground: true });
    await popup.close();
    const pdf = await PDFDocument.load(bytes);
    assert.equal(pdf.getPageCount(), expectedCount);
    for (const pdfPage of pdf.getPages()) {
      assert.ok(Math.abs(pdfPage.getWidth() - width) < 1);
      assert.ok(Math.abs(pdfPage.getHeight() - height) < 1);
    }
    const task = getDocument({ data: Uint8Array.from(bytes), useSystemFonts: true });
    try {
      const doc = await task.promise;
      return await Promise.all(Array.from({ length: doc.numPages }, async (_, index) => {
        const p = await doc.getPage(index + 1);
        return (await p.getTextContent()).items;
      }));
    } finally {
      await task.destroy();
    }
  }
  async function printedPages(label, expectedCount) {
    await page.getByRole('button', { name: label, exact: true }).click();
    await preview();
    return pdfPages(`Cetak ${label}`, expectedCount);
  }
  const receipts = await printedPages('Kwitansi', 2);
  assert.ok(receipts[0].some((item) => item.str === 'INV/2026/01' && item.transform[5] > 420));
  assert.ok(receipts[0].some((item) => item.str === 'Nama Penandatangan Dokumen Contoh untuk Cetak'));
  assert.ok(receipts[0].some((item) => item.str === 'INV/2026/02' && item.transform[5] < 420));
  assert.ok(receipts[1].some((item) => item.str === 'INV/2026/05' && item.transform[5] > 420));
  const acknowledgments = await printedPages('Tanda terima', 3);
  for (const [index, number] of ['01', '02', '05'].entries()) {
    assert.ok(acknowledgments[index].some((item) => item.str === `INV/2026/${number}`));
    assert.ok(acknowledgments[index].some((item) => item.str === 'Catatan pengembalian QA'));
  }
  await selection.selectOption('range');
  await page.getByLabel('Rentang nomor urut', { exact: true }).fill('2-3');
  const range = await printedPages('Kwitansi', 1);
  assert.ok(range[0].some((item) => item.str === 'INV/2026/02'));
  assert.ok(range[0].some((item) => item.str === 'INV/2026/05'));
  assert.ok(!range[0].some((item) => item.str === 'INV/2026/01'));
  await selection.selectOption('all');
  const billing = await printedPages('Billing', 3);
  assert.ok(billing[0].some((item) => item.str === 'Petugas Piutang Satu'));
  assert.ok(billing[1].some((item) => item.str === 'Petugas Piutang Dua'));

  await selection.selectOption('current');
  const packet = await pdfPages('Pratinjau paket PDF', 3, { twoUp: 0 });
  assert.ok(packet[0].some((item) => item.str === 'Catatan pengembalian QA'));
  assert.ok(packet[1].some((item) => item.str === 'INV/2026/01'));
  assert.ok(packet[2].some((item) => item.str === 'INVOICE'));
  assert.ok(packet.every((items) => items.some((item) => item.str?.includes('PT Contoh Satu'))));

  await selection.selectOption('range');
  await page.getByLabel('Rentang nomor urut', { exact: true }).fill('2-3');
  const packetRange = await pdfPages('Pratinjau paket PDF', 6, { twoUp: 0 });
  for (const [index, number] of ['02', '05'].entries()) {
    const [delivery, receipt, invoicePage] = packetRange.slice(index * 3, index * 3 + 3);
    assert.ok(delivery.some((item) => item.str === 'Catatan pengembalian QA'));
    assert.ok(receipt.some((item) => item.str === `INV/2026/${number}`));
    assert.ok(invoicePage.some((item) => item.str === 'INVOICE'));
    assert.ok([delivery, receipt, invoicePage].every((items) =>
      items.some((item) => item.str?.includes(`INV/2026/${number}`))));
  }

  await selection.selectOption('all');
  await page.getByRole('button', { name: 'Kwitansi', exact: true }).click();
  await page.getByText('Atur layout cetak dan PDF', { exact: true }).click();
  await page.getByRole('checkbox', { name: 'Tanda terima', exact: true }).uncheck();
  await page.getByRole('checkbox', { name: 'Billing', exact: true }).uncheck();
  const receiptPreview = page.locator('.smail-billing-preview[aria-busy="false"]');
  const upper = receiptPreview.locator('.billing-print-slot').nth(0);
  const lower = receiptPreview.locator('.billing-print-slot').nth(1);
  await upper.getByText('INV/2026/01', { exact: true }).waitFor();
  await lower.getByText('INV/2026/02', { exact: true }).waitFor();
  const receiptPacket = await pdfPages('Pratinjau paket PDF', 2, { twoUp: 2 });
  assert.ok(receiptPacket[0].some((item) => item.str === 'INV/2026/01' && item.transform[5] > 420));
  assert.ok(receiptPacket[0].some((item) => item.str === 'INV/2026/02' && item.transform[5] < 420));
  assert.ok(receiptPacket[1].some((item) => item.str === 'INV/2026/05' && item.transform[5] > 420));
  await invoice.selectOption('2');
  await upper.getByText('INV/2026/05', { exact: true }).waitFor();
  assert.equal(await receiptPreview.locator('.billing-print-slot').count(), 1);
  await invoice.selectOption('0');
  await page.getByLabel('Kwitansi per lembar').selectOption('1');
  const singleReceiptPacket = await pdfPages('Pratinjau paket PDF', 3, { twoUp: 0 });
  assert.ok(singleReceiptPacket[1].some((item) => item.str === 'INV/2026/02'));
  await page.getByRole('button', { name: 'Reset layout', exact: true }).click();

  await selection.selectOption('workbook');
  await page.getByLabel('Ukuran kertas PDF').selectOption('A5');
  await page.getByLabel('Orientasi PDF').selectOption('landscape');
  await page.getByLabel('Susunan paket PDF').selectOption('kind');
  const printOptions = page.locator('details').filter({ has: page.locator('summary', { hasText: /^Atur layout cetak dan PDF$/ }) })
    .filter({ has: page.getByLabel('Ukuran kertas PDF') });
  await printOptions.getByRole('checkbox', { name: 'Tanda terima', exact: true }).uncheck();
  await page.getByRole('button', { name: 'Naikkan urutan Billing' }).click();
  await page.getByRole('button', { name: 'Kwitansi', exact: true }).click();
  await page.getByText('Margin, posisi, dan skala', { exact: true }).click();
  await printOptions.getByLabel('Margin kiri (mm)', { exact: true }).fill('12');
  await page.getByLabel('Skala dari ukuran pas (%)').fill('75');
  await page.getByLabel('Posisi horizontal').selectOption('right');
  await page.getByLabel('Posisi vertikal').selectOption('bottom');
  await page.getByLabel('Jarak antarkwitansi (mm)').fill('6');
  await page.getByLabel('Tampilkan garis potong').uncheck();
  const customPacket = await pdfPages('Pratinjau paket PDF', 6, { width: 595.28, height: 419.53, twoUp: 2, cutLine: 0 });
  assert.ok(customPacket.slice(0, 4).every((items) => items.some((item) => item.str === 'INVOICE')));
  assert.ok(customPacket[3].some((item) => item.str?.includes('INV/2026/99')));
  const lastReceipts = customPacket[5];
  assert.ok(lastReceipts.some((item) => item.str === 'INV/2026/05' && item.transform[5] > 210));
  assert.ok(lastReceipts.some((item) => item.str === 'INV/2026/99' && item.transform[5] < 210));
  assert.ok(customPacket.every((items) => !items.some((item) => item.str === 'Catatan pengembalian QA')));
  await page.getByRole('button', { name: 'Reset layout', exact: true }).click();
  assert.equal(await page.getByLabel('Ukuran kertas PDF').inputValue(), 'A4');
  assert.equal(await page.getByLabel('Kwitansi per lembar').inputValue(), '2');

  await page.reload();
  await page.locator('input[type="search"]').first().fill('Smart Mailing');
  await page.getByRole('button').filter({ hasText: 'Smart Mailing' }).first().click();
  await page.getByRole('button', { name: 'Billing & tanda terima', exact: true }).click();
  await page.getByLabel('Kertas kerja Excel (.xlsx)').setInputFiles(file('billing.xlsx', original));
  await page.getByText('Cost center — QA-001 · Penagih Petugas Piutang Satu', { exact: true }).waitFor();
  await page.getByText('Template, stempel, dan pengaturan lain', { exact: true }).click();
  const stored = page.getByRole('combobox', { name: /^Template Kwitansi/ });
  await stored.locator('option').filter({ hasText: 'lebar.docx' }).waitFor({ state: 'attached' });
  assert.equal(await stored.locator('option:checked').innerText(), 'lebar.docx');
  await page.getByRole('button', { name: 'Buku alamat', exact: true }).click();
  await page.getByRole('button', { name: 'Cost center', exact: true }).click();
  await page.getByText('Impor cost center dari JSON', { exact: true }).click();
  const ubProfile = {
    code: 'UB QA', issuerAddressId: issuer.id, collectorAddressId: collector.id,
    outletCodes: ['QA-001', 'KF.0007'], accountingCodes: { 'QA-001': 'QAODOO0001', 'KF.0007': 'QAODOO0002' },
    bank: 'Bank Uji\nRekening UB',
    signer: 'BM Uji', role: 'Manajer Uji',
  };
  const updatedAccount = 'No. Rek. 1234567890\nA/N Perusahaan Contoh\nBank Uji Cabang Bogor';
  const ubFile = file('ub.json', Buffer.from(JSON.stringify({ version: 1, addresses: [issuer, collector], billingProfile: ubProfile })));
  for (const [count, message] of [[2, '2 outlet baru'], [0, '0 outlet baru']]) {
    await page.getByLabel('File JSON cost center').setInputFiles(ubFile);
    await page.getByRole('button', { name: 'Terapkan impor cost center' }).click();
    await page.getByText(`UB QA siap. ${message} ditautkan ke master penagihan.`, { exact: true }).waitFor();
    if (count) {
      await page.getByRole('button', { name: 'Edit KF.0007', exact: true }).click();
      assert.equal(await page.getByLabel('Master penagihan UB').inputValue(), 'UB QA');
      assert.equal(await page.getByLabel('Rekening penagihan (opsional)').inputValue(), ubProfile.bank);
      await page.getByRole('button', { name: 'Edit master UB' }).click();
      await page.getByLabel('Rekening penagihan (opsional)').fill(updatedAccount);
      await page.getByRole('button', { name: 'Simpan cost center' }).click();
    }
  }
  await page.getByRole('button', { name: 'Billing & tanda terima', exact: true }).click();
  await page.getByText('Cost center — QAODOO0001 · UB QA · Penagih Petugas Piutang Satu', { exact: true }).waitFor();
  await page.getByRole('button', { name: 'Billing', exact: true }).click();
  await preview();
  await page.getByText('Unduh kertas kerja dari Cost Center', { exact: true }).click();
  await page.getByRole('combobox', { name: 'Cost Center untuk kertas kerja' }).selectOption('UB QA');
  await page.getByText('Satu Excel untuk 2 outlet.', { exact: false }).waitFor();
  const unitDownload = page.waitForEvent('download');
  await downloadTemplate.click();
  const unitWorkbook = XLSX.read(await readFile(await (await unitDownload).path()));
  const unitRows = XLSX.utils.sheet_to_json(unitWorkbook.Sheets.Penagihan, { header: 1 });
  assert.deepEqual(unitRows.slice(1), [
    ['QAODOO0002', 'KLINIK KF.0007 - JUANDA'],
    ['QAODOO0001', 'Klinik Uji Satu'],
  ]);
  const sharedArchive = await archive('Unduh ZIP dan Excel');
  const sharedBill = await wordZip(sharedArchive, Object.keys(sharedArchive.files).find((name) => name.startsWith('001_') && name.endsWith('/billing.docx')));
  const sharedXml = await assertMarks(sharedBill, 0);
  for (const expected of ['No. Rek. 1234567890', 'A/N Perusahaan Contoh', 'Bank Uji Cabang Bogor', 'BM Uji', 'Jl. Sumber Master 12', 'Petugas Piutang Satu', 'PT Contoh Satu']) {
    assert.ok(sharedXml.includes(expected), expected);
  }
  assert.ok(!sharedXml.includes('Rekening lama QA'));
  await page.getByLabel('Template Billing (.docx)', { exact: true }).setInputFiles(file('catatan-billing.docx', await template([
    '{Debitur}', '{NomorInvoice}', '{Tanggal}', '{Jumlah}', '{RekeningRingkas}', '{TeleponPenagihInternasional}',
  ])));
  await page.getByRole('combobox', { name: 'Template Billing', exact: true })
    .locator('option:checked').filter({ hasText: 'catatan-billing.docx' }).waitFor({ state: 'attached' });
  await preview();
  const shortNote = page.locator('.smail-billing-preview');
  await shortNote.getByText('Bank Uji - 1234567890', { exact: true }).waitFor();
  await shortNote.getByText('+62 810-0000-001', { exact: true }).waitFor();
  const accountingWorkbook = XLSX.read(original);
  accountingWorkbook.Sheets.Penagihan.H3.v = 'QAODOO0001';
  await page.getByLabel('Kertas kerja Excel (.xlsx)').setInputFiles(file('odoo.xlsx',
    XLSX.write(accountingWorkbook, { type: 'buffer', bookType: 'xlsx' })));
  await page.getByText('Cost center — QAODOO0001 · UB QA · Penagih Petugas Piutang Satu', { exact: true }).waitFor();
  await preview();
  await page.getByRole('button', { name: 'Buku alamat', exact: true }).click();
  await page.getByRole('button', { name: 'Cost center', exact: true }).click();
  const centerSearch = page.getByRole('searchbox', { name: 'Cari cost center' });
  await centerSearch.fill('tidak ada pusat ini');
  await page.getByText('Tidak ada cost center yang cocok.').waitFor();
  await centerSearch.fill('UB QA');
  const centerList = page.getByRole('list', { name: 'Daftar cost center' });
  assert.equal(await centerList.getByRole('button').count(), 3);
  await centerList.getByRole('button', { name: 'Edit UB QA', exact: true }).click();
  const deleteMaster = page.getByRole('button', { name: 'Hapus', exact: true });
  await deleteMaster.click();
  let confirmation = page.getByRole('dialog', { name: 'Hapus UB QA?' });
  await confirmation.getByText('2 outlet akan memakai salinan', { exact: false }).waitFor();
  await page.keyboard.press('Escape');
  assert.ok(await deleteMaster.evaluate((element) => element === document.activeElement));
  await deleteMaster.click();
  await confirmation.getByRole('button', { name: 'Hapus cost center' }).click();
  await page.getByText('Cost center UB QA dihapus.', { exact: true }).waitFor();
  assert.ok(await centerSearch.evaluate((element) => element === document.activeElement));
  const afterMasterDelete = await page.evaluate(() => JSON.parse(localStorage.getItem('smart-mailing:v1:workspace')));
  assert.equal(afterMasterDelete.costCenters['UB QA'], undefined);
  for (const code of ['QA-001', 'KF.0007']) {
    assert.equal(afterMasterDelete.costCenters[code].profileCode, undefined);
    assert.equal(afterMasterDelete.costCenters[code].bank, updatedAccount);
  }
  await centerSearch.fill('KF.0007');
  await centerList.getByRole('button', { name: 'Edit KF.0007', exact: true }).click();
  await page.getByRole('button', { name: 'Hapus', exact: true }).click();
  confirmation = page.getByRole('dialog', { name: 'Hapus KF.0007?' });
  await confirmation.getByRole('button', { name: 'Hapus cost center' }).click();
  await page.getByText('Cost center KF.0007 dihapus.', { exact: true }).waitFor();
  const afterOutletDelete = await page.evaluate(() => JSON.parse(localStorage.getItem('smart-mailing:v1:workspace')));
  assert.equal(afterOutletDelete.costCenters['KF.0007'], undefined);
  assert.equal(afterOutletDelete.addresses.length, afterMasterDelete.addresses.length);
  await centerSearch.fill('QAODOO0001');
  await centerList.getByRole('button', { name: 'Edit QA-001', exact: true }).waitFor();
  await page.getByRole('button', { name: 'Hapus semua', exact: true }).click();
  const bulkDialog = page.getByRole('dialog', { name: 'Hapus semua cost center?' });
  await bulkDialog.getByRole('button', { name: 'Batal', exact: true }).click();
  await centerList.getByRole('button', { name: 'Edit QA-001', exact: true }).waitFor();
  await page.getByRole('button', { name: 'Hapus semua', exact: true }).click();
  await bulkDialog.getByRole('button', { name: 'Hapus semua cost center', exact: true }).click();
  await page.getByText('Semua cost center dihapus.', { exact: true }).waitFor();
  const afterBulkDelete = await page.evaluate(() => JSON.parse(localStorage.getItem('smart-mailing:v1:workspace')));
  assert.deepEqual(afterBulkDelete.costCenters, {});
  assert.deepEqual(afterBulkDelete.addresses, afterOutletDelete.addresses);
  await page.reload();
  const afterReload = await page.evaluate(() => JSON.parse(localStorage.getItem('smart-mailing:v1:workspace')));
  assert.deepEqual(afterReload.costCenters, {});
  assert.deepEqual(errors, []);
  console.log('Billing smoke passed for all three documents, cost centers, saved templates, date fill, A4 batch printing and ordered PDF packets.');
} finally {
  await browser.close();
}
