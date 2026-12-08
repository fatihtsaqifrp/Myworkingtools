import test from 'node:test';
import assert from 'node:assert/strict';
import { toTerbilang } from '../src/utils/terbilang.mjs';

test('converts required Indonesian integer examples', () => {
  const cases = new Map([
    ['0', 'nol'], ['11', 'sebelas'], ['100', 'seratus'], ['101', 'seratus satu'],
    ['1.000', 'seribu'], ['1.001', 'seribu satu'], ['1.000.000', 'satu juta'],
    ['2.500.000.250', 'dua miliar lima ratus juta dua ratus lima puluh'],
  ]);
  for (const [input, expected] of cases) assert.equal(toTerbilang(input), expected);
});

test('converts decimal digits, negatives, and optional rupiah suffix', () => {
  assert.equal(toTerbilang('1,5'), 'satu koma lima');
  assert.equal(toTerbilang('-12,05', { rupiah: true }), 'minus dua belas koma nol lima rupiah');
});

test('rejects ambiguous, malformed, overlong, and out-of-range input', () => {
  for (const input of ['', '1,', '1,2,3', '1.23', '1e3', 'Rp 100', '1000000000000000', '1,1234567']) {
    assert.throws(() => toTerbilang(input));
  }
});
