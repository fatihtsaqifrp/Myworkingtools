import test from 'node:test';
import assert from 'node:assert/strict';
import { convertEpoch, makeUuids, parseCron } from '../src/utils/dev-utilities.mjs';

test('converts epoch seconds and milliseconds to ISO', () => {
  assert.deepEqual(convertEpoch('0'), { milliseconds: 0, seconds: 0, iso: '1970-01-01T00:00:00.000Z' });
  assert.equal(convertEpoch('1000', 'seconds').iso, '1970-01-01T00:16:40.000Z');
  assert.equal(convertEpoch('1000', 'milliseconds').iso, '1970-01-01T00:00:01.000Z');
  assert.throws(() => convertEpoch('nope'));
});

test('generates unique RFC 4122 version 4 UUIDs and enforces the count bound', () => {
  const values = makeUuids(20);
  assert.equal(new Set(values).size, 20);
  assert.ok(values.every((value) => /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)));
  assert.throws(() => makeUuids(501));
});

test('explains common cron expressions and rejects unsupported/invalid values', () => {
  const from = new Date(2026, 0, 1, 8, 0, 0);
  const everyHour = parseCron('0 * * * *', { from, limit: 2 });
  assert.equal(everyHour[0].getHours(), 9);
  assert.equal(everyHour[1].getHours(), 10);
  const weekday = parseCron('30 9 * * 1-5', { from, limit: 1 });
  assert.equal(weekday[0].getDay(), 4);
  assert.throws(() => parseCron('*/0 * * * *'));
  assert.throws(() => parseCron('* * * *'));
});
