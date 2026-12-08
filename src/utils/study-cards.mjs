export const MAX_STUDY_CARDS = 500;
const MAX_SIDE_LENGTH = 2000;

export function validateStudyCards(value) {
  if (!Array.isArray(value) || value.length > MAX_STUDY_CARDS) throw new Error('Daftar kartu belajar tidak valid atau melewati 500 kartu.');
  const ids = new Set();
  for (const card of value) {
    if (!card || typeof card !== 'object' || Array.isArray(card) || typeof card.id !== 'string' || !card.id || card.id.length > 100 || ids.has(card.id)) throw new Error('ID kartu belajar tidak valid atau duplikat.');
    if (typeof card.front !== 'string' || !card.front.trim() || card.front.length > MAX_SIDE_LENGTH || typeof card.back !== 'string' || !card.back.trim() || card.back.length > MAX_SIDE_LENGTH) throw new Error('Pertanyaan dan jawaban wajib diisi (maksimal 2.000 karakter).');
    ids.add(card.id);
  }
  return value;
}

export function parseStudyCards(raw) {
  try { return validateStudyCards(JSON.parse(raw)); } catch { return []; }
}

export function parseBulkStudyCards(text) {
  const cards = text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean).map((line, index) => {
    const separator = line.includes('\t') ? '\t' : line.includes('|') ? '|' : '';
    if (!separator) throw new Error(`Baris ${index + 1}: pisahkan pertanyaan dan jawaban dengan tanda | atau tombol Tab.`);
    const splitAt = line.indexOf(separator);
    const front = line.slice(0, splitAt).trim();
    const back = line.slice(splitAt + separator.length).trim();
    if (!front || !back) throw new Error(`Baris ${index + 1}: pertanyaan dan jawaban harus terisi.`);
    return { id: `bulk-${index}-${front.slice(0, 30)}`, front, back };
  });
  if (!cards.length) throw new Error('Belum ada kartu. Isi satu baris per kartu dengan format pertanyaan | jawaban.');
  return validateStudyCards(cards);
}

export function randomIndex(length, cryptoSource = globalThis.crypto) {
  if (!Number.isSafeInteger(length) || length < 1 || length > 0x100000000) throw new RangeError('Jumlah pilihan tidak valid.');
  if (!cryptoSource?.getRandomValues) return Math.floor(Math.random() * length);
  const range = 0x100000000;
  const limit = range - (range % length);
  const values = new Uint32Array(1);
  do { cryptoSource.getRandomValues(values); } while (values[0] >= limit);
  return values[0] % length;
}

export function createQuizRound(cards, limit = 10, chooseIndex = randomIndex) {
  const eligible = validateStudyCards(cards).filter((card) => cards.some((other) => other.id !== card.id && other.back.trim().toLocaleLowerCase() !== card.back.trim().toLocaleLowerCase()));
  if (eligible.length < 2) throw new Error('Kuis perlu minimal dua kartu dengan jawaban yang berbeda.');
  const pool = [...eligible];
  for (let index = pool.length - 1; index > 0; index -= 1) {
    const other = chooseIndex(index + 1);
    [pool[index], pool[other]] = [pool[other], pool[index]];
  }
  return pool.slice(0, Math.max(1, Math.min(limit, pool.length))).map((card) => {
    const answers = [...new Set(eligible.filter((item) => item.id !== card.id).map((item) => item.back.trim()).filter((answer) => answer.toLocaleLowerCase() !== card.back.trim().toLocaleLowerCase()))];
    for (let index = answers.length - 1; index > 0; index -= 1) {
      const other = chooseIndex(index + 1);
      [answers[index], answers[other]] = [answers[other], answers[index]];
    }
    const options = [card.back.trim(), ...answers.slice(0, 3)];
    for (let index = options.length - 1; index > 0; index -= 1) {
      const other = chooseIndex(index + 1);
      [options[index], options[other]] = [options[other], options[index]];
    }
    return { cardId: card.id, question: card.front, answer: card.back.trim(), options };
  });
}
