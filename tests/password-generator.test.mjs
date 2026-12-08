import assert from 'node:assert/strict';
import test from 'node:test';
import { estimatePasswordEntropy, generatePassword, getPasswordAlphabet } from '../src/utils/password-generator.mjs';

function deterministicCrypto() {
  let value = 0;
  return { getRandomValues(array) { array[0] = value++ * 31 + 7; return array; } };
}

test('generates requested length and includes every selected character group', () => {
  const password = generatePassword({ length: 20, lowercase: true, uppercase: true, numbers: true, symbols: true }, deterministicCrypto());
  assert.equal(password.length, 20);
  assert.match(password, /[a-z]/);
  assert.match(password, /[A-Z]/);
  assert.match(password, /[0-9]/);
  assert.match(password, /[!@#$%^&*()\-_=+\[\]{};:,.?/]/);
});

test('excludes visually confusing characters and honors selected groups', () => {
  const alphabet = getPasswordAlphabet({ lowercase: true, uppercase: true, numbers: false, symbols: false, excludeConfusing: true });
  assert.doesNotMatch(alphabet, /[O0Il1|]/);
  const password = generatePassword({ length: 32, lowercase: false, uppercase: true, numbers: false, symbols: false, excludeConfusing: true }, deterministicCrypto());
  assert.match(password, /^[A-HJ-NP-Z]+$/);
});

test('rejects invalid lengths and missing or unusable groups', () => {
  for (const length of [3, 129, 4.5, Number.NaN]) assert.throws(() => generatePassword({ length }, deterministicCrypto()), /antara 4 dan 128/);
  assert.throws(() => generatePassword({ length: 16, lowercase: false, uppercase: false, numbers: false, symbols: false }, deterministicCrypto()), /Pilih setidaknya satu/);
});

test('requires a cryptographic random source and estimates entropy', () => {
  assert.throws(() => generatePassword({ length: 12 }, null), /Web Crypto/);
  assert.equal(estimatePasswordEntropy(10, 2), 10);
  assert.equal(estimatePasswordEntropy(-1, 0), 0);
});

test('uses rejection sampling when a random word falls in the biased tail', () => {
  let calls = 0;
  const cryptoProvider = { getRandomValues(array) { calls += 1; array[0] = calls === 1 ? 0xffff_ffff : 4; return array; } };
  const password = generatePassword({ length: 4, lowercase: true, uppercase: false, numbers: false, symbols: false }, cryptoProvider);
  assert.equal(password.length, 4);
  assert.ok(calls > 4, 'the out-of-range sample should be discarded and requested again');
});
