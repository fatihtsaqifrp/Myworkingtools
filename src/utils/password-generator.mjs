const CHARACTER_GROUPS = Object.freeze({
  lowercase: 'abcdefghijklmnopqrstuvwxyz',
  uppercase: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
  numbers: '0123456789',
  symbols: '!@#$%^&*()-_=+[]{};:,.?/',
});
const CONFUSING = new Set('O0Il1|'.split(''));
const UINT32_RANGE = 0x1_0000_0000;

export function getPasswordAlphabet(options) {
  let alphabet = Object.entries(CHARACTER_GROUPS)
    .filter(([key]) => options[key])
    .map(([, characters]) => characters)
    .join('');
  if (options.excludeConfusing) alphabet = [...alphabet].filter((character) => !CONFUSING.has(character)).join('');
  return alphabet;
}

function secureIndex(cryptoProvider, maxExclusive) {
  if (!cryptoProvider || typeof cryptoProvider.getRandomValues !== 'function') {
    throw new Error('Browser tidak menyediakan Web Crypto yang aman. Gunakan browser modern melalui HTTPS.');
  }
  const limit = Math.floor(UINT32_RANGE / maxExclusive) * maxExclusive;
  const values = new Uint32Array(1);
  do cryptoProvider.getRandomValues(values); while (values[0] >= limit);
  return values[0] % maxExclusive;
}

export function generatePassword({ length, lowercase = true, uppercase = true, numbers = true, symbols = true, excludeConfusing = false }, cryptoProvider = globalThis.crypto) {
  if (!Number.isInteger(length) || length < 4 || length > 128) throw new Error('Panjang password harus bilangan bulat antara 4 dan 128.');
  const selected = Object.entries({ lowercase, uppercase, numbers, symbols }).filter(([, enabled]) => enabled);
  if (!selected.length) throw new Error('Pilih setidaknya satu jenis karakter.');
  if (length < selected.length) throw new Error(`Panjang harus minimal ${selected.length} karakter agar setiap kelompok terpilih dapat dipakai.`);
  const alphabet = getPasswordAlphabet({ lowercase, uppercase, numbers, symbols, excludeConfusing });
  if (!alphabet) throw new Error('Pilihan tidak menyisakan karakter yang dapat digunakan.');

  const characters = selected.map(([key]) => {
    const group = getPasswordAlphabet({ lowercase: key === 'lowercase', uppercase: key === 'uppercase', numbers: key === 'numbers', symbols: key === 'symbols', excludeConfusing });
    if (!group) throw new Error('Pilihan tidak menyisakan karakter yang dapat digunakan.');
    return group[secureIndex(cryptoProvider, group.length)];
  });
  while (characters.length < length) characters.push(alphabet[secureIndex(cryptoProvider, alphabet.length)]);
  for (let index = characters.length - 1; index > 0; index -= 1) {
    const swapIndex = secureIndex(cryptoProvider, index + 1);
    [characters[index], characters[swapIndex]] = [characters[swapIndex], characters[index]];
  }
  return characters.join('');
}

export function estimatePasswordEntropy(length, alphabetSize) {
  if (!Number.isInteger(length) || length < 0 || !Number.isInteger(alphabetSize) || alphabetSize < 1) return 0;
  return length * Math.log2(alphabetSize);
}
