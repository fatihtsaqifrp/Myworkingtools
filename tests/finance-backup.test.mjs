import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FinanceBackupError,
  hashFinanceDeviceToken,
  sanitizeFinanceBackupSnapshot,
} from '../server/finance-backup.mjs';

test('finance backup keeps ledger fields but strips receipts and unrelated data', () => {
  const snapshot = sanitizeFinanceBackupSnapshot({
    profiles: [{ id: 'p1', name: 'Saya', businessName: '', email: 'private@example.test' }],
    entries: [{ id: 'e1', profileId: 'p1', amount: 125000, description: 'Makan', receipt: { data: 'base64-image' }, note: 'ignored' }],
    accounts: [{ id: 'a1', name: 'Bank', openingBalance: 200000, number: 'ignored' }],
    quotes: { BBCA: { price: 9000, currency: 'IDR', asOf: '2026-12-03', source: 'test', raw: 'ignored' } },
  });

  assert.deepEqual(snapshot.profiles[0], { id: 'p1', name: 'Saya', businessName: '' });
  assert.deepEqual(snapshot.entries[0], { id: 'e1', profileId: 'p1', amount: 125000, description: 'Makan' });
  assert.deepEqual(snapshot.accounts[0], { id: 'a1', name: 'Bank', openingBalance: 200000 });
  assert.deepEqual(snapshot.quotes.BBCA, { price: 9000, currency: 'IDR', asOf: '2026-12-03', source: 'test' });
});

test('device token is stored as a stable SHA-256 digest', () => {
  const token = 'ab'.repeat(32);
  assert.equal(hashFinanceDeviceToken(token), hashFinanceDeviceToken(token.toUpperCase()));
  assert.notEqual(hashFinanceDeviceToken(token), token);
  assert.throws(() => hashFinanceDeviceToken('short'), (error) => error instanceof FinanceBackupError && error.status === 401);
});

test('oversized ledger snapshots are rejected without truncation', () => {
  assert.throws(
    () => sanitizeFinanceBackupSnapshot({
      profiles: [],
      entries: [{ id: 'e1', description: 'x'.repeat(520 * 1024) }],
    }),
    (error) => error instanceof FinanceBackupError && error.status === 413,
  );
});
