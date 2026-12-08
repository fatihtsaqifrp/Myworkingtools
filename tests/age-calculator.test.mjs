import assert from 'node:assert/strict';
import test from 'node:test';
import { calculateAge, parseCalendarDate } from '../src/utils/age-calculator.mjs';

test('calculates age on birthday and the next birthday countdown', () => {
  assert.deepEqual(calculateAge('2000-06-15', '2026-06-15'), { years: 26, months: 0, days: 0, totalDays: 9496, nextBirthday: '2026-06-15', daysUntilBirthday: 0 });
  assert.deepEqual(calculateAge('2000-06-15', '2026-06-14'), { years: 25, months: 11, days: 30, totalDays: 9495, nextBirthday: '2026-06-15', daysUntilBirthday: 1 });
});

test('clamps month boundaries and handles leap-day birthdays on February 28 in common years', () => {
  assert.deepEqual(calculateAge('2000-01-31', '2000-02-29'), { years: 0, months: 1, days: 0, totalDays: 29, nextBirthday: '2001-01-31', daysUntilBirthday: 337 });
  assert.deepEqual(calculateAge('2000-02-29', '2025-02-28'), { years: 25, months: 0, days: 0, totalDays: 9131, nextBirthday: '2025-02-28', daysUntilBirthday: 0 });
});

test('rejects invalid dates, future birthdays, and wrong date formats', () => {
  assert.throws(() => parseCalendarDate('2025-02-29'), /Tanggal tidak valid/);
  assert.throws(() => parseCalendarDate('15/06/2000'), /YYYY-MM-DD/);
  assert.throws(() => calculateAge('2026-01-01', '2025-12-31'), /tidak boleh setelah/);
});
