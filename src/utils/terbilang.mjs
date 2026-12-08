const SMALL = ['', 'satu', 'dua', 'tiga', 'empat', 'lima', 'enam', 'tujuh', 'delapan', 'sembilan', 'sepuluh', 'sebelas'];
const SCALES = ['', 'ribu', 'juta', 'miliar', 'triliun'];

function sayChunk(value) {
  if (value === 0) return '';
  if (value < 12) return SMALL[value];
  if (value < 20) return `${SMALL[value - 10]} belas`;
  if (value < 100) return `${SMALL[Math.floor(value / 10)]} puluh${value % 10 ? ` ${sayChunk(value % 10)}` : ''}`;
  if (value < 200) return `seratus${value % 100 ? ` ${sayChunk(value % 100)}` : ''}`;
  return `${SMALL[Math.floor(value / 100)]} ratus${value % 100 ? ` ${sayChunk(value % 100)}` : ''}`;
}

function sayInteger(value) {
  if (!Number.isSafeInteger(value) || value < 0 || value > 999_999_999_999_999) throw new RangeError('Angka harus antara 0 dan 999.999.999.999.999.');
  if (value === 0) return 'nol';
  const words = [];
  let remaining = value;
  for (let scale = 0; remaining > 0; scale += 1) {
    const chunk = remaining % 1000;
    if (chunk) {
      const chunkWords = scale === 1 && chunk === 1 ? 'seribu' : `${sayChunk(chunk)}${scale ? ` ${SCALES[scale]}` : ''}`;
      words.unshift(chunkWords.trim());
    }
    remaining = Math.floor(remaining / 1000);
  }
  return words.join(' ');
}

function parseLocalizedNumber(input) {
  const value = String(input).trim();
  const match = value.match(/^(-?)(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d+))?$/);
  if (!match) throw new TypeError('Masukkan angka tanpa simbol mata uang atau format ambigu.');
  const integerText = match[2].replaceAll('.', '');
  const decimalText = match[3] ?? '';
  if (decimalText.length > 6) throw new RangeError('Maksimal enam angka di belakang desimal.');
  const integer = Number(integerText);
  if (!Number.isSafeInteger(integer) || integer > 999_999_999_999_999) throw new RangeError('Angka maksimal 999.999.999.999.999.');
  return { negative: match[1] === '-', integer, decimalText };
}

export function toTerbilang(input, { rupiah = false } = {}) {
  const { negative, integer, decimalText } = parseLocalizedNumber(input);
  const words = [negative ? 'minus' : '', sayInteger(integer)];
  if (decimalText) words.push('koma', ...decimalText.split('').map((digit) => Number(digit) === 0 ? 'nol' : SMALL[Number(digit)]));
  if (rupiah) words.push('rupiah');
  return words.filter(Boolean).join(' ');
}
