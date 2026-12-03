import assert from 'node:assert/strict';
import test from 'node:test';
import { generateShortSlug, normalizeDestination, normalizeShortSlug } from '../server/short-links.mjs';

test('normalizes custom slugs and rejects invalid or reserved paths', () => {
  assert.equal(normalizeShortSlug(' My-Page_2 '), 'my-page_2');
  assert.throws(() => normalizeShortSlug('ab'), /3–32 karakter/);
  assert.throws(() => normalizeShortSlug('api'), /dipakai/);
});

test('accepts web URLs and rejects unsafe protocols or embedded credentials', () => {
  assert.equal(normalizeDestination(' https://example.com/a?q=1 '), 'https://example.com/a?q=1');
  assert.throws(() => normalizeDestination('javascript:alert(1)'), /HTTP\/HTTPS/);
  assert.throws(() => normalizeDestination('https://user:pass@example.com'), /kredensial/);
});

test('generates unique 8-character path slugs', () => {
  const existing = new Set(['00000000']);
  const slug = generateShortSlug(existing);
  assert.match(slug, /^[a-f0-9]{8}$/);
  assert.equal(existing.has(slug), false);
});
