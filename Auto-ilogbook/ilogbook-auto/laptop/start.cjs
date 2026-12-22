const { spawnSync } = require('node:child_process');
const { existsSync } = require('node:fs');
const { join } = require('node:path');
process.chdir(__dirname);
if (Number(process.versions.node.split('.')[0]) < 22) {
  console.error('Pasang Node.js 22 atau lebih baru dari https://nodejs.org/');
  process.exit(1);
}
if (!existsSync(join(__dirname, 'node_modules', '.package-lock.json'))) {
  console.log('Menyiapkan aplikasi untuk pertama kali. Tunggu hingga browser terbuka.');
  const result = spawnSync('npm', ['ci', '--omit=dev', '--ignore-scripts', '--no-audit', '--no-fund'],
    { stdio: 'inherit', shell: process.platform === 'win32' });
  if (result.status !== 0) process.exit(1);
}
require('./local.cjs').launch().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
