import assert from 'node:assert/strict';
import { test } from 'node:test';
import { promisify } from 'node:util';
import { getClientIp } from '../server/live-rooms.mjs';
import { createRateLimiter } from '../server/rate-limit.mjs';
import { isPublicSourceAddress, lookupPublicSource } from '../server/similarity-scraper.mjs';

test('rate limiter enforces client limits, caps new entries and reclaims inactive entries', () => {
  const limited = createRateLimiter(2);
  assert.equal(limited('first', 1, 0), false);
  assert.equal(limited('first', 1, 1), true);
  assert.equal(limited('second', 1, 1), false);
  assert.equal(limited('third', 1, 1), true);
  assert.equal(limited('third', 1, 60_001), false);
  assert.equal(limited('fourth', 1, 60_001), false);
});

test('client identity uses the connection or a validated Render edge address', (t) => {
  const request = {
    socket: { remoteAddress: '127.0.0.1' },
    headers: { 'x-forwarded-for': '198.51.100.1', 'cf-connecting-ip': '203.0.113.1' },
  };
  const previous = process.env.RENDER;
  t.after(() => {
    if (previous === undefined) delete process.env.RENDER;
    else process.env.RENDER = previous;
  });
  delete process.env.RENDER;
  assert.equal(getClientIp(request), '127.0.0.1');
  process.env.RENDER = 'true';
  assert.equal(getClientIp(request), '203.0.113.1');
  request.headers['cf-connecting-ip'] = 'invalid';
  assert.equal(getClientIp(request), '127.0.0.1');
});

test('citation address policy accepts public IPv4 and denies nonpublic ranges', async () => {
  assert.equal(isPublicSourceAddress('8.8.8.8'), true);
  for (const address of ['127.0.0.1', '10.0.0.1', '198.18.0.1', '::1']) {
    assert.equal(isPublicSourceAddress(address), false);
  }
  await assert.rejects(promisify(lookupPublicSource)('localhost', { all: true }), /public IPv4/);
});
