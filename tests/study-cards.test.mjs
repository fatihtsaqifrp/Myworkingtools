import assert from 'node:assert/strict';
import test from 'node:test';
import { createQuizRound, parseBulkStudyCards, parseStudyCards, randomIndex, validateStudyCards } from '../src/utils/study-cards.mjs';

const cards = [
  { id: 'a', front: 'Apa ibu kota Indonesia?', back: 'Jakarta' },
  { id: 'b', front: '2 + 2 = ?', back: '4' },
  { id: 'c', front: 'Warna daun umumnya?', back: 'Hijau' },
  { id: 'd', front: 'Planet tempat kita tinggal?', back: 'Bumi' },
];

test('validates card content, unique IDs, and storage limits', () => {
  assert.equal(validateStudyCards(cards), cards);
  assert.deepEqual(parseStudyCards(JSON.stringify(cards)), cards);
  assert.deepEqual(parseStudyCards('{bad'), []);
  assert.throws(() => validateStudyCards([{ id: 'x', front: ' ', back: 'jawaban' }]), /wajib diisi/);
  assert.throws(() => validateStudyCards([cards[0], cards[0]]), /duplikat/);
  assert.throws(() => validateStudyCards(Array.from({ length: 501 }, (_, index) => ({ id: String(index), front: 'Q', back: 'A' }))), /500 kartu/);
});

test('imports one question and answer per line using pipe or tab separators', () => {
  assert.deepEqual(parseBulkStudyCards('Ibu kota? | Jakarta\n2+2?\t4').map(({ front, back }) => [front, back]), [['Ibu kota?', 'Jakarta'], ['2+2?', '4']]);
  assert.throws(() => parseBulkStudyCards('baris tanpa pemisah'), /Baris 1/);
  assert.throws(() => parseBulkStudyCards('pertanyaan |'), /Baris 1/);
});

test('creates a quiz with distinct choices and one correct answer per question', () => {
  const round = createQuizRound(cards, 3, () => 0);
  assert.equal(round.length, 3);
  for (const question of round) {
    assert.ok(question.options.length >= 2 && question.options.length <= 4);
    assert.equal(question.options.filter((option) => option === question.answer).length, 1);
    assert.ok(question.options.includes(question.answer));
  }
  assert.throws(() => createQuizRound([cards[0], { id: 'same', front: 'Another?', back: 'Jakarta' }]), /minimal dua kartu/);
});

test('random choice uses rejection sampling and validates choice count', () => {
  const values = [0xffffffff, 7];
  const source = { getRandomValues(array) { array[0] = values.shift(); return array; } };
  assert.equal(randomIndex(3, source), 1);
  assert.throws(() => randomIndex(0), RangeError);
});
