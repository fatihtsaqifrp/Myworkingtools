import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const repoUrl = execFileSync('git', ['remote', 'get-url', 'origin'], { encoding: 'utf8' }).trim();
const webUrl = repoUrl.replace(/\.git$/, '').replace(/^git@github\.com:/, 'https://github.com/');
const wikiUrl = `${webUrl}.wiki.git`;
const worktree = mkdtempSync(join(tmpdir(), 'fatihworkingtools-wiki-'));
const run = (args, options = {}) => execFileSync('git', args, { cwd: worktree, stdio: 'inherit', ...options });

try {
  try {
    execFileSync('git', ['clone', wikiUrl, worktree], { stdio: 'inherit' });
  } catch {
    // GitHub creates the wiki Git repository on its first successful push.
    run(['init', '--initial-branch=master']);
    run(['remote', 'add', 'origin', wikiUrl]);
  }
  cpSync(resolve('wiki-pages'), worktree, { recursive: true });
  writeFileSync(join(worktree, 'Changelog.md'), readFileSync('CHANGELOG.md', 'utf8'));
  run(['add', '--all']);
  const changed = execFileSync('git', ['status', '--porcelain'], { cwd: worktree, encoding: 'utf8' }).trim();
  if (!changed) {
    console.log('Wiki sudah sinkron; tidak ada perubahan untuk push.');
  } else {
    run(['commit', '-m', 'Sync project wiki and changelog']);
    const branch = execFileSync('git', ['branch', '--show-current'], { cwd: worktree, encoding: 'utf8' }).trim() || 'master';
    run(['push', 'origin', `${branch}:master`]);
    console.log(`Wiki berhasil diperbarui: ${wikiUrl}`);
  }
} finally {
  rmSync(worktree, { recursive: true, force: true });
}
