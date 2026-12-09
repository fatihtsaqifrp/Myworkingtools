import test from 'node:test';
import assert from 'node:assert/strict';
import { hasRapidFullPads, parseMenstrualDailyLogs, validateMenstrualDailyLogs } from '../src/utils/menstrual-daily.mjs';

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

test('round-trips pain scores and pad changes alongside legacy days', () => {
  const change = { time: '2026-12-09T02:00:00.000Z', full: false };
  const day = { ...valid[0], date: '2026-12-09', pain: 0, padChanges: [change] };
  assert.deepEqual(parseMenstrualDailyLogs(JSON.stringify([...valid, day])), [...valid, day]);
  assert.throws(() => validateMenstrualDailyLogs([{ ...day, pain: 11 }]), /nyeri/);
  assert.throws(() => validateMenstrualDailyLogs([{ ...day, padChanges: [change, change] }]), /pembalut/);
  assert.throws(() => validateMenstrualDailyLogs([{ ...day, padChanges: [{ ...change, time: 'bad' }] }]), /pembalut/);
});

test('detects consecutive fast full pads across midnight, without treating routine changes as heavy bleeding', () => {
  const first = { time: '2026-12-08T23:15:00.000Z', full: false };
  const second = { time: '2026-12-09T00:00:00.000Z', full: true };
  const third = { time: '2026-12-09T01:00:00.000Z', full: true };
  assert.equal(hasRapidFullPads([third, first, second], [second, third]), true);
  assert.equal(hasRapidFullPads([first, second, third], [first]), false);
  assert.equal(hasRapidFullPads([first, { ...second, full: false }, third], [second, third]), false);
  assert.equal(hasRapidFullPads([second, third], [second, third]), false);
});
