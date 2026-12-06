import assert from 'node:assert/strict';
import test from 'node:test';
import { formatChangelogEntry, insertChangelogEntry } from '../scripts/changelog-utils.mjs';

test('formats commit date, short hash, version, and a readable subject once', () => {
  assert.equal(
    formatChangelogEntry({ date: '2026-12-06', hash: 'abc1234', version: '1.2.3.4', subject: '[v1.2.3.4] Fix export' }),
    '- 2026-12-06 · `abc1234` · `v1.2.3.4` — Fix export',
  );
});

test('puts a new commit at the top of its date group and avoids duplicates', () => {
  const current = '# Changelog\n\n## 2026-12-06\n\n- old entry\n\n## 2026-12-05\n\n- older entry\n';
  const entry = '- `abc1234` new entry';
  const updated = insertChangelogEntry(current, entry, '2026-12-06', 'abc1234');
  assert.match(updated, /## 2026-12-06\n\n- `abc1234` new entry\n- old entry/);
  assert.equal(insertChangelogEntry(updated, entry, '2026-12-06', 'abc1234'), updated);
});

test('creates a newest date group above the existing history', () => {
  const current = '# Changelog\n\nIntro.\n\n## 2026-12-05\n\n- prior\n';
  const updated = insertChangelogEntry(current, '- latest', '2026-12-06', 'def5678');
  assert.ok(updated.indexOf('## 2026-12-06') < updated.indexOf('## 2026-12-05'));
  assert.match(updated, /## 2026-12-06\n\n- latest/);
});
