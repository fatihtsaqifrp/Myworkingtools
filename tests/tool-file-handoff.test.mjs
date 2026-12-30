import assert from 'node:assert/strict';
import test from 'node:test';
import { canHandoffPdf, createToolFileHandoff, pdfHandoffFile, researchHandoffFile } from '../src/utils/pending-tool-files.ts';

const pdf = new Blob(['%PDF-1.7'], { type: 'application/pdf' });
const result = { blob: pdf, fileName: 'merged', elapsedSeconds: 1, speedPagesPerSec: 1 };

test('only the selected tool can take the same file reference, and only once', () => {
  const file = pdfHandoffFile(result, 'Dokumen Baru.pdf');
  const handoff = createToolFileHandoff();
  assert.equal(file.name, 'Dokumen Baru.pdf');
  assert.equal(handoff.offer('compress', file), true);
  handoff.keepOnly('compress');
  assert.equal(handoff.take('sign'), null);
  assert.equal(handoff.take('compress'), file);
  assert.equal(handoff.take('compress'), null);
  assert.equal(handoff.offer('sign', file), true);
  handoff.keepOnly(null);
  assert.equal(handoff.take('sign'), null);
  assert.equal(createToolFileHandoff().take('sign'), null);
});

test('excludes ZIP, partial, oversized and mismatched results', () => {
  const handoff = createToolFileHandoff();
  const image = new File(['pixels'], 'scan.jpg', { type: 'image/jpeg' });
  const chunk = new Blob([new Uint8Array(1024 * 1024)]);
  const maxPdf = new Blob(Array(100).fill(chunk), { type: 'application/pdf' });
  const tooLarge = new Blob([maxPdf, 'x'], { type: 'application/pdf' });
  assert.equal(canHandoffPdf(result), true);
  assert.equal(canHandoffPdf(result, true), false);
  assert.equal(canHandoffPdf({ ...result, skippedFiles: [{ name: 'partial.pdf', error: 'Unreadable' }] }), false);
  assert.equal(canHandoffPdf({ ...result, blob: new Blob(['PK'], { type: 'application/zip' }) }), false);
  assert.equal(canHandoffPdf({ ...result, blob: maxPdf }), true);
  assert.equal(canHandoffPdf({ ...result, blob: tooLarge }), false);
  assert.equal(handoff.offer('protect', pdfHandoffFile({ ...result, blob: tooLarge }, 'large')), false);
  assert.equal(handoff.offer('sign', image), false);
  assert.equal(handoff.offer('ocr', image), true);
  assert.equal(handoff.take('ocr'), image);
});

test('Research only accepts complete text that fits the import limit', async () => {
  const handoff = createToolFileHandoff();
  const file = researchHandoffFile('Teks sintetis', 'scan_ocr.txt');
  assert.equal(await file.text(), 'Teks sintetis');
  assert.equal(handoff.offer('ai-research-studio', file), true);
  assert.equal(handoff.take('ai-research-studio'), file);
  assert.equal(researchHandoffFile('  ', 'empty.txt'), null);
  assert.equal(researchHandoffFile('é'.repeat(125_001), 'oversized.txt'), null);
  assert.equal(handoff.offer('ai-research-studio', pdfHandoffFile(result, 'wrong type')), false);
});
