import assert from 'node:assert/strict';
import test from 'node:test';
import { getScheduledSeasonalTheme } from '../src/utils/seasonal-schedule.mjs';

test('uses Christmas through Dec 28 in Jakarta time', () => {
  assert.equal(getScheduledSeasonalTheme(new Date('2026-12-28T16:59:59Z')), 'christmas');
});

test('switches to New Year at the start of Dec 29 in Jakarta time', () => {
  assert.equal(getScheduledSeasonalTheme(new Date('2026-12-28T17:00:00Z')), 'newyear');
});

test('keeps New Year through Jan 10 in Jakarta time', () => {
  assert.equal(getScheduledSeasonalTheme(new Date('2027-01-10T16:59:59Z')), 'newyear');
});

test('returns to default from Jan 11 in Jakarta time', () => {
  assert.equal(getScheduledSeasonalTheme(new Date('2027-01-10T17:00:00Z')), 'default');
});

test('uses default before the seasonal schedule begins', () => {
  assert.equal(getScheduledSeasonalTheme(new Date('2026-11-30T16:59:59Z')), 'default');
});
