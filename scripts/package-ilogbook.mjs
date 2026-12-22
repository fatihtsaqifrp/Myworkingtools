import JSZip from 'jszip';
import { readFile, mkdir, writeFile } from 'node:fs/promises';

const base = new URL('../Auto-ilogbook/ilogbook-auto/', import.meta.url);
const output = new URL('../dist/downloads/', import.meta.url);
const zip = new JSZip();
const folder = zip.folder('iLogbook-Laptop');
// Explicit allowlist: never distribute user workbooks, session data or run reports.
for (const file of [
  'package.json', 'package-lock.json', 'server.js', 'login.js',
  'config/selectors.json', 'config/icd10-master.json',
  'laptop/start.cjs', 'laptop/local.cjs', 'laptop/Mulai.cmd', 'laptop/Mulai.command', 'laptop/BACA-DULU.txt',
  'laptop/ui/index.html', 'laptop/ui/local.js', 'laptop/ui/local.css',
]) {
  let data = await readFile(new URL(file, base));
  if (file.endsWith('.cmd')) data = data.toString().replace(/\r?\n/g, '\r\n');
  folder.file(file.replace(/^laptop\//, ''), data, { unixPermissions: file.endsWith('.command') ? 0o100755 : 0o100644 });
}
folder.file('LICENSE', await readFile(new URL('../LICENSE', import.meta.url)));
await mkdir(output, { recursive: true });
await writeFile(new URL('iLogbook-Laptop.zip', output), await zip.generateAsync({ type: 'nodebuffer', platform: 'UNIX', compression: 'DEFLATE' }));
