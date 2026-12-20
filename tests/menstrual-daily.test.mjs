import test from 'node:test';
import assert from 'node:assert/strict';
import { menstrualTimeline, hasRapidFullPads, parseMenstrualDailyLogs, validateMenstrualDailyLogs } from '../src/utils/menstrual-daily.mjs';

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

const range = (startDate, endDate, flow = 'Sedang') => ({ startDate, endDate, flow });
const log = (date, flow) => ({ ...valid[0], date, flow });

test('daily overrides, adjacent days and overlapping ranges share one period', () => {
  const ranges = [range('2026-12-03', '2026-12-05'), range('2026-12-01', '2026-12-04')];
  const logs = [log('2026-12-06', 'Ringan'), log('2026-12-03', 'Deras')];
  const { periods, flowOn } = menstrualTimeline(ranges, logs);
  assert.deepEqual(periods, [{ startDate: '2026-12-01', endDate: '2026-12-06', finished: false }]);
  assert.equal(flowOn('2026-12-03'), 'Deras');
  assert.equal(flowOn('2026-12-04'), 'Sedang');
  assert.equal(menstrualTimeline(ranges, []).periods[0].finished, true);
});

test('explicit no flow ends overlapping ranges without creating a phantom restart', () => {
  const ranges = [range('2026-11-29', '2026-12-04'), range('2026-11-30', '2026-12-06')];
  const { periods, flowOn } = menstrualTimeline(ranges, [log('2026-12-01', 'Tidak ada')]);
  assert.deepEqual(periods, [{ startDate: '2026-11-29', endDate: '2026-11-30', finished: true }]);
  assert.equal(flowOn('2026-12-01'), 'Tidak ada');
  assert.equal(flowOn('2026-12-02'), undefined);
  assert.equal(menstrualTimeline(ranges, []).periods[0].endDate, '2026-12-06');
});

test('only a confirmed end contributes a daily duration, isolated spotting is not a start', () => {
  const logs = [log('2026-01-01', 'Bercak'), log('2026-01-03', 'Ringan'), log('2026-01-04', 'Bercak'),
    log('2026-01-05', 'Tidak ada'), log('2026-02-01', 'Deras')];
  assert.deepEqual(menstrualTimeline([], logs).periods, [
    { startDate: '2026-01-03', endDate: '2026-01-04', finished: true },
    { startDate: '2026-02-01', endDate: '2026-02-01', finished: false },
  ]);
});

test('saving other details without recording flow leaves range intact after reload', () => {
  const day = { ...log('2026-12-03', 'Tidak ada'), flowRecorded: false };
  const logs = parseMenstrualDailyLogs(JSON.stringify([day]));
  const timeline = menstrualTimeline([range('2026-12-01', '2026-12-05')], logs);
  assert.equal(timeline.flowOn(day.date), 'Sedang');
  assert.equal(timeline.periods[0].endDate, '2026-12-05');
  assert.throws(() => validateMenstrualDailyLogs([{ ...day, flowRecorded: 'no' }]));
});
