import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { formatChangelogEntry } from './changelog-utils.mjs';

const raw = execFileSync('git', [
  'log', '--pretty=format:%cs%x09%h%x09%s', '--date=short',
], { encoding: 'utf8' });
const commits = raw.split('\n').filter(Boolean).map((line) => {
  const [date, hash, subject] = line.split('\t');
  const version = subject.match(/\[v(\d+\.\d+\.\d+\.\d+)\]/)?.[1] ?? '';
  return { date, hash, subject, version };
});

const byDate = new Map();
for (const commit of commits) {
  const entries = byDate.get(commit.date) ?? [];
  entries.push(formatChangelogEntry(commit));
  byDate.set(commit.date, entries);
}

const sections = [...byDate.entries()]
  .map(([date, entries]) => `## ${date}\n\n${entries.join('\n')}`)
  .join('\n\n');
const content = `# Changelog\n\nRiwayat lengkap commit repo, dari commit pertama hingga HEAD. Versi dicantumkan jika ada pada pesan commit. Entri terbaru ditampilkan lebih dahulu.\n\n${sections}\n`;
writeFileSync('CHANGELOG.md', content);
console.log(`CHANGELOG.md dibuat dari ${commits.length} commit.`);
