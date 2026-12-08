import test from 'node:test';
import assert from 'node:assert/strict';
import { PDFDocument, PDFName } from 'pdf-lib';
import { readPdfMetadata, sanitizePdfMetadata } from '../src/utils/pdf-metadata.mjs';

test('shows metadata then removes Info fields and XMP while preserving pages', async () => {
  const source = await PDFDocument.create();
  source.addPage([300, 400]);
  source.setTitle('Private sample title');
  source.setAuthor('Sample Author');
  source.setSubject('Private subject');
  source.setKeywords(['private', 'sample']);
  source.setCreator('Fixture creator');
  source.setProducer('Fixture producer');
  source.setCreationDate(new Date('2024-01-02T03:04:05Z'));
  source.setModificationDate(new Date('2024-02-03T04:05:06Z'));
  source.catalog.set(PDFName.of('Metadata'), source.context.register(source.context.flateStream(new TextEncoder().encode('<x:xmpmeta>fixture</x:xmpmeta>'))));
  const original = await source.save();
  const before = await readPdfMetadata(original);
  assert.equal(before.author, 'Sample Author');
  assert.equal(before.xmp, true);

  const cleanedBytes = await sanitizePdfMetadata(original);
  const after = await readPdfMetadata(cleanedBytes);
  assert.equal(after.author, '');
  assert.equal(after.title, '');
  assert.equal(after.subject, '');
  assert.equal(after.keywords, '');
  assert.equal(after.creator, '');
  assert.equal(after.producer, '');
  assert.equal(after.creationDate, '');
  assert.equal(after.modificationDate, '');
  assert.equal(after.xmp, false);
  const reopened = await PDFDocument.load(cleanedBytes);
  assert.equal(reopened.getPageCount(), 1);
});
