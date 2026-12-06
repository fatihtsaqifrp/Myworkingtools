import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { chromium } from 'playwright';
import { Document, Packer, Paragraph } from 'docx';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import * as XLSX from 'xlsx';

const output = resolve('test-fixtures');
await mkdir(output, { recursive: true });
const browser = await chromium.launch({
  headless: true,
  ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH } : {}),
  args: ['--no-sandbox'],
});

try {
  const page = await browser.newPage();
  const images = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 320;
    canvas.height = 180;
    const context = canvas.getContext('2d');
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.fillStyle = '#111111';
    context.font = '20px sans-serif';
    context.fillText('SAMPLE TEST RECEIPT', 20, 45);
    context.font = '16px sans-serif';
    context.fillText('Coffee      25000', 20, 90);
    context.fillText('Bread       12000', 20, 120);
    context.fillText('Total       37000', 20, 155);
    return Object.fromEntries(['png', 'jpeg', 'webp'].map((format) => [format, canvas.toDataURL(`image/${format}`, 0.9).split(',')[1]]));
  });
  const png = Buffer.from(images.png, 'base64');
  await writeFile(resolve(output, 'sample.png'), png);
  await writeFile(resolve(output, 'sample.jpg'), Buffer.from(images.jpeg, 'base64'));
  await writeFile(resolve(output, 'sample.webp'), Buffer.from(images.webp, 'base64'));

  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const textPage = pdf.addPage([612, 792]);
  textPage.drawText('Synthetic fixture PDF - no personal data', { x: 48, y: 740, size: 14, font, color: rgb(0, 0, 0) });
  textPage.drawText('Page 1: sample text for local tool testing.', { x: 48, y: 710, size: 12, font });
  await writeFile(resolve(output, 'text.pdf'), await pdf.save());

  const scanned = await PDFDocument.create();
  const embedded = await scanned.embedPng(png);
  const scanPage = scanned.addPage([612, 792]);
  scanPage.drawImage(embedded, { x: 48, y: 500, width: 320, height: 180 });
  await writeFile(resolve(output, 'scan.pdf'), await scanned.save());

  const manyPages = await PDFDocument.create();
  const manyPagesFont = await manyPages.embedFont(StandardFonts.Helvetica);
  for (let index = 1; index <= 25; index += 1) {
    manyPages.addPage().drawText(`Synthetic page ${index}`, { x: 50, y: 750, size: 14, font: manyPagesFont });
  }
  await writeFile(resolve(output, 'many-pages.pdf'), await manyPages.save());

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet([
    ['Name', 'Department', 'Amount'], ['Sample A', 'Operations', 100], ['Sample B', 'Research', 250],
  ]), 'Small');
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet([
    [' Name ', 'Value', 'Value'], ['  padded row ', '12', 'duplicate header'], ['', 'not a number', ''],
  ]), 'Messy');
  await writeFile(resolve(output, 'sample.xlsx'), XLSX.write(workbook, { type: 'buffer' }));

  const largeSheet = [['row', 'label', 'amount'], ...Array.from({ length: 5000 }, (_, index) => [index + 1, `Synthetic row ${index + 1}`, (index + 1) * 3])];
  const largeBook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(largeBook, XLSX.utils.aoa_to_sheet(largeSheet), 'Large');
  await writeFile(resolve(output, 'large.xlsx'), XLSX.write(largeBook, { type: 'buffer' }));
  await writeFile(resolve(output, 'messy.csv'), ' Name ,Value,Value\n" padded row ",12,duplicate header\n,not a number,\n');
  await writeFile(resolve(output, 'large.csv'), `${largeSheet.map((row) => row.join(',')).join('\n')}\n`);
  await writeFile(resolve(output, 'wrong-format.txt'), 'This is plain text and intentionally not a supported binary document.\n');

  const docx = new Document({ sections: [{ children: [new Paragraph('Synthetic test document'), new Paragraph('No personal or patient information is included.')] }] });
  await writeFile(resolve(output, 'sample.docx'), await Packer.toBuffer(docx));

  const recordings = await page.evaluate(async () => {
    async function record(kind) {
      const chunks = [];
      const stream = kind === 'audio'
        ? (() => { const audio = new AudioContext(); const oscillator = audio.createOscillator(); const destination = audio.createMediaStreamDestination(); oscillator.connect(destination); oscillator.start(); return { stream: destination.stream, cleanup: () => { oscillator.stop(); void audio.close(); } }; })()
        : (() => { const canvas = document.createElement('canvas'); canvas.width = 160; canvas.height = 90; const ctx = canvas.getContext('2d'); const timer = setInterval(() => { ctx.fillStyle = `hsl(${Date.now() % 360} 60% 60%)`; ctx.fillRect(0, 0, 160, 90); }, 100); return { stream: canvas.captureStream(5), cleanup: () => clearInterval(timer) }; })();
      const recorder = new MediaRecorder(stream.stream);
      const result = new Promise((resolve, reject) => {
        recorder.ondataavailable = (event) => { if (event.data.size) chunks.push(event.data); };
        recorder.onerror = () => reject(new Error('MediaRecorder fixture creation failed'));
        recorder.onstop = async () => resolve(Array.from(new Uint8Array(await new Blob(chunks, { type: recorder.mimeType }).arrayBuffer())));
      });
      recorder.start();
      await new Promise((resolve) => setTimeout(resolve, 1200));
      recorder.stop();
      const bytes = await result;
      stream.cleanup();
      return bytes;
    }
    return { audio: await record('audio'), video: await record('video') };
  });
  await writeFile(resolve(output, 'sample-audio.webm'), Buffer.from(recordings.audio));
  await writeFile(resolve(output, 'sample-video.webm'), Buffer.from(recordings.video));
} finally {
  await browser.close();
}

console.log(`Generated synthetic fixtures in ${output}`);
