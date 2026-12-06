import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import { Document, Packer, Paragraph, TextRun } from 'docx';
import JSZip from 'jszip';

const browser = await chromium.launch({
  headless: true,
  ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH } : {}),
  args: ['--no-sandbox'],
});

try {
  const templateBytes = await Packer.toBuffer(new Document({ sections: [{ children: [new Paragraph({ children: [new TextRun('Hello {Name} from {Department}!')] })] }] }));
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const pageErrors = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));
  await page.goto(process.env.SMOKE_URL ?? 'http://127.0.0.1:5173/', { waitUntil: 'networkidle' });
  await page.getByPlaceholder('Mau ngapain? Cari alat di sini...').fill('Buat dokumen massal');
  await page.getByRole('button').filter({ hasText: 'Buat dokumen massal' }).first().click();

  await page.getByRole('button', { name: 'Coba dengan contoh' }).click();
  await page.getByRole('button', { name: 'Baca kolom data' }).click();
  await page.getByLabel('Kolom nama file (opsional)').waitFor({ state: 'visible' });
  const exampleDownloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Buat dokumen dan unduh ZIP' }).click();
  const exampleDownload = await exampleDownloadPromise;
  const exampleArchive = await JSZip.loadAsync(await readFile(await exampleDownload.path()));
  const exampleDocs = Object.keys(exampleArchive.files).filter((name) => name.endsWith('.docx'));
  assert.equal(exampleDocs.length, 2);
  for (const name of exampleDocs) {
    const doc = await JSZip.loadAsync(await exampleArchive.file(name).async('uint8array'));
    const xml = await doc.file('word/document.xml').async('string');
    assert.ok(xml.includes(name.includes('001') ? 'Ayu' : 'Raka'));
    assert.ok(xml.includes(name.includes('001') ? 'Design' : 'Engineering'));
  }

  for (let run = 0; run < 2; run += 1) {
    if (run === 1) {
      await page.setViewportSize({ width: 360, height: 800 });
      await page.getByRole('button', { name: /aktifkan mode gelap|enable dark mode/i }).click();
    }
    await page.locator('input[type="file"]').nth(0).setInputFiles({ name: 'template.docx', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', buffer: templateBytes });
    await page.locator('input[type="file"]').nth(1).setInputFiles({ name: 'people.csv', mimeType: 'text/csv', buffer: Buffer.from('Name,Department\nSample One,Research\nSample Two,Operations\n') });
    await page.getByRole('button', { name: 'Baca kolom data' }).click();
    const filenameColumn = page.getByLabel('Kolom nama file (opsional)');
    await filenameColumn.waitFor({ state: 'visible' });
    await filenameColumn.selectOption('Name');

    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Buat dokumen dan unduh ZIP' }).click();
    const download = await downloadPromise;
    const archive = await JSZip.loadAsync(await readFile(await download.path()));
    assert.deepEqual(Object.keys(archive.files).filter((name) => !archive.files[name].dir).sort(), ['001_Sample One.docx', '002_Sample Two.docx']);
    for (const name of Object.keys(archive.files).filter((entry) => entry.endsWith('.docx'))) {
      const documentZip = await JSZip.loadAsync(await archive.file(name).async('uint8array'));
      const xml = await documentZip.file('word/document.xml').async('string');
      const expectedName = name.includes('One') ? 'Sample One' : 'Sample Two';
      assert.ok(xml.includes(expectedName));
      assert.ok(xml.includes(name.includes('One') ? 'Research' : 'Operations'));
    }
  }

  assert.deepEqual(pageErrors, [], `page errors: ${pageErrors.join('; ')}`);
  console.log('Mail Merge smoke passed twice; each ZIP reopened and contained two personalized DOCX files with expected fields.');
} finally {
  await browser.close();
}
