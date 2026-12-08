import test from 'node:test';
import assert from 'node:assert/strict';
import { elapsedMs, formatDuration, MAX_TIMER_MS, remainingMs, validateDuration } from '../src/utils/timer-stopwatch.mjs';

test('validates timer bounds and input fields', () => {
  assert.equal(validateDuration(0, 1), true);
  assert.equal(validateDuration(1440, 0), true);
  assert.equal(validateDuration(1440, 1), false);
  assert.equal(validateDuration(0, 0), false);
  assert.equal(validateDuration(1, 60), false);
  assert.equal(MAX_TIMER_MS, 86_400_000);
});

test('uses timestamps for countdowns and elapsed stopwatch including pauses', () => {
  assert.equal(remainingMs(10_000, 7_000), 3_000);
  assert.equal(remainingMs(10_000, 12_000), 0);
  assert.equal(elapsedMs(1_000, 2_000, 10_000), 11_000);
});

test('formats elapsed and countdown time predictably', () => {
  assert.equal(formatDuration(0), '00:00:00');
  assert.equal(formatDuration(61_001), '00:01:02');
  assert.equal(formatDuration(3_661_000), '01:01:01');
});
