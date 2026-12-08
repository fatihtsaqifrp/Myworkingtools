import test from 'node:test';
import assert from 'node:assert/strict';
import { addBusinessDays, countBusinessDaysInclusive, dateDifference, parseCalendarDate } from '../src/utils/date-workday.mjs';

test('calculates calendar date differences in either direction', () => {
  assert.deepEqual(dateDifference('2026-12-01', '2026-12-08'), { days: 7, direction: 1 });
  assert.deepEqual(dateDifference('2026-12-08', '2026-12-01'), { days: 7, direction: -1 });
  assert.deepEqual(dateDifference('2026-12-08', '2026-12-08'), { days: 0, direction: 0 });
});

test('adds business days excluding start date, weekends, and configured holidays', () => {
  assert.equal(addBusinessDays('2026-12-04', 1), '2026-12-07');
  assert.equal(addBusinessDays('2026-12-07', -1), '2026-12-04');
  assert.equal(addBusinessDays('2026-12-04', 1, { holidays: ['2026-12-07'] }), '2026-12-08');
  assert.equal(addBusinessDays('2026-12-04', 1, { weekends: [5, 6] }), '2026-12-06');
});

test('counts inclusive working days and rejects invalid dates/configuration', () => {
  assert.equal(countBusinessDaysInclusive('2026-12-07', '2026-12-11'), 5);
  assert.equal(countBusinessDaysInclusive('2026-12-07', '2026-12-11', { holidays: ['2026-12-09'] }), 4);
  assert.throws(() => parseCalendarDate('2026-02-31'));
  assert.throws(() => addBusinessDays('2026-12-01', 1.5));
  assert.throws(() => addBusinessDays('2026-12-01', 1, { weekends: [0, 0, 1, 2, 3, 4, 5, 6] }));
  assert.throws(() => countBusinessDaysInclusive('2026-12-01', '2026-12-03', { weekends: [7] }));
});
