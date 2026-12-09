import { readFile, writeFile, mkdir, realpath } from 'node:fs/promises';
import { basename, dirname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { parseWorkbook } from '../src/utils/smart-mailing/workbook.ts';

const [source, output] = process.argv.slice(2);
if (!source || !output) {
  console.error('Usage: node scripts/generate-address-seed.mjs input.xlsx /private/path/smart-mailing-private.seed.json');
  process.exit(1);
}
const repo = await realpath(fileURLToPath(new URL('..', import.meta.url)));
const dest = resolve(output);
if (dest.startsWith(repo + sep)) throw new Error('Write private seeds outside the repository.');
const raw = await readFile(source);
const seed = parseWorkbook(raw, basename(source));
if (!seed.addresses.length) throw new Error('The workbook contains no importable addresses.');
seed.seedVersion = 'excel-v1:' + createHash('sha256').update(raw).digest('hex');
await mkdir(dirname(dest), { recursive: true, mode: 0o700 });
if ((await realpath(dirname(dest)) + sep).startsWith(repo + sep)) throw new Error('Write private seeds outside the repository.');
await writeFile(dest, JSON.stringify(seed, null, 2) + '\n', { flag: 'wx', mode: 0o600 });
console.log(JSON.stringify({ found: seed.report.found, processed: seed.report.processed, duplicates: seed.report.duplicates, review: seed.report.review.length }));
