import test from 'node:test';
import assert from 'node:assert/strict';
import { assertTimeZone, getWorldTimes, wallTimeToInstant } from '../src/utils/world-clock.mjs';

test('converts wall-clock meetings across DST-aware IANA zones', () => {
  const summer = wallTimeToInstant('2026-07-01T09:00', 'Europe/London');
  assert.equal(summer.instant.toISOString(), '2026-07-01T08:00:00.000Z');
  const winter = wallTimeToInstant('2026-01-01T09:00', 'Europe/London');
  assert.equal(winter.instant.toISOString(), '2026-01-01T09:00:00.000Z');
});

test('reports ambiguous and nonexistent local times at DST transitions', () => {
  const ambiguous = wallTimeToInstant('2026-11-01T01:30', 'America/New_York');
  assert.equal(ambiguous.ambiguous, true);
  assert.equal(ambiguous.instant.toISOString(), '2026-11-01T05:30:00.000Z');
  assert.throws(() => wallTimeToInstant('2026-03-08T02:30', 'America/New_York'), /tidak ada/);
});

test('rejects invalid dates/zones and formats a city comparison', () => {
  assert.throws(() => assertTimeZone('Not/A_Zone'));
  assert.throws(() => wallTimeToInstant('2026-02-30T08:00', 'Asia/Jakarta'));
  const values = getWorldTimes(new Date('2026-01-01T00:00:00Z'), ['Asia/Jakarta', 'Europe/London'], 'en-US');
  assert.equal(values.length, 2);
  assert.match(values[0].label, /January/);
});
