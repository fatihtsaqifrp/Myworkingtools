import assert from 'node:assert/strict';
import test from 'node:test';
import { financeCsvEntryKey, parseFinanceCsv } from '../src/utils/finance-csv.mjs';

const accounts = [
  { id: 'cash-1', name: 'Kas' },
  { id: 'bank-1', name: 'Bank' },
  { id: 'loan-1', name: 'Kartu kredit', accountType: 'credit_card' },
];

test('parses English and Indonesian headers, local dates, and IDR thousands separators', () => {
  const parsed = parseFinanceCsv(
    'tanggal;jenis;keterangan;kategori;nominal;rekening\n05/01/2026;pengeluaran;Belanja;Rumah;Rp 1.250.000;Kas\n2026-01-06;income;Gaji;Payroll;10,5;Bank\n',
    accounts,
    'cash-1',
  );
  assert.equal(parsed.fatalError, undefined);
  assert.deepEqual(parsed.errors, []);
  assert.equal(parsed.rows.length, 2);
  assert.deepEqual(parsed.rows.map(({ date, kind, amount, accountId }) => ({ date, kind, amount, accountId })), [
    { date: '2026-01-05', kind: 'expense', amount: 1_250_000, accountId: 'cash-1' },
    { date: '2026-01-06', kind: 'income', amount: 10.5, accountId: 'bank-1' },
  ]);
});

test('keeps valid rows in preview and reports invalid rows without importing them', () => {
  const parsed = parseFinanceCsv(
    'date,type,description,amount\n2026-01-05,expense,Coffee,25000\n2026-02-31,income,Invalid date,1000\n2026-01-06,transfer,Unsupported type,2000\n',
    accounts,
    'cash-1',
  );
  assert.equal(parsed.rows.length, 1);
  assert.equal(parsed.errors.length, 2);
  assert.match(parsed.errors[0].message, /Tanggal tidak valid/);
  assert.match(parsed.errors[1].message, /Jenis harus/);
});

test('rejects missing required columns, missing accounts, and files over the row limit', () => {
  assert.match(parseFinanceCsv('date,description\n2026-01-01,Missing', accounts).fatalError, /Kolom wajib/);
  const noCash = parseFinanceCsv('date,type,description,amount\n2026-01-01,expense,Coffee,1000', [accounts[2]]);
  assert.match(noCash.errors[0].message, /Tidak ada rekening kas\/bank/);
  const tooMany = `date,type,description,amount\n${Array.from({ length: 501 }, (_, i) => `2026-01-01,expense,Row ${i},1`).join('\n')}`;
  assert.match(parseFinanceCsv(tooMany, accounts).fatalError, /Maksimal 500/);
});

test('dedupe keys ignore description/category case and retain account identity', () => {
  const base = { profileId: 'p1', book: 'personal', date: '2026-01-01', kind: 'expense', description: 'Coffee', category: 'Food', amount: 25000, account: 'Kas', accountId: 'cash-1' };
  assert.equal(financeCsvEntryKey(base), financeCsvEntryKey({ ...base, description: ' coffee ', category: 'food' }));
  assert.notEqual(financeCsvEntryKey(base), financeCsvEntryKey({ ...base, accountId: 'bank-1' }));
});
