import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import JSZip from 'jszip';
import PptxGenJS from 'pptxgenjs';

const deck = new PptxGenJS();
deck.layout = 'LAYOUT_WIDE';
const slide = deck.addSlide();
slide.addText('Synthetic audit slide', { x: 1, y: 1, w: 4, h: 1 });
slide.addImage({
  data: `data:image/png;base64,${(await readFile('test-fixtures/sample.png')).toString('base64')}`,
  x: 1, y: 2, w: 1, h: 1,
});
const bytes = await deck.write({ outputType: 'nodebuffer' });
assert.ok(bytes.length > 0);
const archive = await JSZip.loadAsync(bytes);
assert.ok(archive.file('ppt/slides/slide1.xml'));
assert.ok(archive.file('ppt/media/image-1-1.png'));
console.log(`PptxGenJS image smoke passed: ${bytes.length} bytes; slide and embedded PNG reopen from ZIP.`);
