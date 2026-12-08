import test from 'node:test';
import assert from 'node:assert/strict';
import { parseMenstrualDailyLogs, validateMenstrualDailyLogs } from '../src/utils/menstrual-daily.mjs';

const valid = [{ date: '2026-12-08', flow: 'Sedang', symptoms: ['Kram'], note: 'Contoh sintetis' }];

test('validates daily bleeding and symptom records within limits', () => {
  assert.deepEqual(validateMenstrualDailyLogs(valid), valid);
  assert.deepEqual(parseMenstrualDailyLogs(JSON.stringify(valid)), valid);
  assert.deepEqual(parseMenstrualDailyLogs('{bad'), []);
});

test('rejects impossible dates, duplicate days, unsupported flow, and long notes', () => {
  assert.throws(() => validateMenstrualDailyLogs([{ ...valid[0], date: '2026-02-30' }]), /Tanggal/);
  assert.throws(() => validateMenstrualDailyLogs([...valid, ...valid]), /duplikat/);
  assert.throws(() => validateMenstrualDailyLogs([{ ...valid[0], flow: 'Extreme' }]), /Intensitas/);
  assert.throws(() => validateMenstrualDailyLogs([{ ...valid[0], note: 'x'.repeat(1001) }]), /batas/);
});
