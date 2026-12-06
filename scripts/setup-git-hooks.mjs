import { execFileSync } from 'node:child_process';

execFileSync('git', ['config', 'core.hooksPath', '.githooks'], { stdio: 'inherit' });
console.log('Git hooks aktif dari .githooks: versi dan prefix pesan diperbarui saat commit; post-commit menambahkan entri ke CHANGELOG.md.');
