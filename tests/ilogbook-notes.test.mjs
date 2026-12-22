import assert from 'node:assert/strict';
import test from 'node:test';
import { splitNotes, parsePatientReply, readTables } from '../src/utils/ilogbook.ts';
import { planNotes, prepareNotes } from '../src/utils/ilogbook-notes.ts';

const sheet = { name: 'RS_UKP', headers: ['diagnosis'], required: ['diagnosis'] };
test('explicit boundaries preserve blank lines and age in narrative', () => {
  assert.deepEqual(splitNotes('Pasien 1\r\nS: A\n\nPasien 32 tahun\nPasien 2: B\n---\nC'), [
    'Pasien 1\nS: A\n\nPasien 32 tahun',
    'Pasien 2: B',
    'C',
  ]);
});
test('reject malformed local table and truncated or nested patient answers', () => {
  assert.throws(() => readTables('| tanggal_pelayanan | diagnosis |\n|---|---|\n| 2026-01-01 | A |\n| X |'));
  for (const reply of ['{"diagnosis":"A"', '[{"diagnosis":"X"}]', '{"diagnosis":"X","other":{}}', '{}'])
    assert.throws(() => parsePatientReply(reply, sheet.headers));
});
test('estimation includes UTF-8 cost and rejects an oversized individual note before any request', async () => {
  const plan = planNotes('A\n---\n' + '漢'.repeat(8000), sheet, {});
  let calls = 0;
  await assert.rejects(
    prepareNotes(
      plan,
      sheet,
      {},
      new Map(),
      new AbortController().signal,
      () => {},
      async () => {
        calls++;
      },
    ),
    /Catatan 2 melebihi/,
  );
  assert.equal(calls, 0);
});
test('a full quota pauses before sending and cancellation prevents the next patient', async () => {
  const plan = planNotes('A', sheet, {});
  const controller = new AbortController();
  let calls = 0;
  const starts = Array(12).fill(Date.now());
  await assert.rejects(
    prepareNotes(
      plan,
      sheet,
      {},
      new Map(),
      controller.signal,
      (message) => {
        assert.match(message, /Jeda kuota/);
        controller.abort();
      },
      async () => {
        calls++;
      },
      starts,
    ),
    { name: 'AbortError' },
  );
  assert.equal(calls, 0);
  assert.equal(starts.length, 12);
});
