const MAX_NAMES = 2_000;
function hashSeed(seed) { let value = 2166136261; for (const char of seed) { value ^= char.charCodeAt(0); value = Math.imul(value, 16777619); } return value >>> 0; }
function seededRandom(seed) { let state = hashSeed(seed) || 0x9e3779b9; return () => { state ^= state << 13; state ^= state >>> 17; state ^= state << 5; return state >>> 0; }; }
function randomIndex(max, nextUint32) { const range = 0x1_0000_0000; const limit = range - range % max; let value; do { value = nextUint32(); } while (value >= limit); return value % max; }
export function createGroupDraw(inputNames, groupValue, mode = 'groups', seed = '', cryptoSource = globalThis.crypto) {
  if (!Array.isArray(inputNames)) throw new TypeError('Daftar nama harus berupa array.');
  const names = inputNames.map((name) => String(name).trim()).filter(Boolean);
  if (names.length < 2 || names.length > MAX_NAMES) throw new RangeError(`Masukkan 2 sampai ${MAX_NAMES} nama.`);
  if (!Number.isInteger(groupValue) || groupValue < 1 || groupValue > names.length) throw new RangeError('Jumlah kelompok atau peserta per kelompok tidak valid.');
  if (!['groups', 'size'].includes(mode)) throw new RangeError('Pilih cara pembagian yang tersedia.');
  const groupCount = mode === 'groups' ? groupValue : Math.ceil(names.length / groupValue);
  if (groupCount < 1 || groupCount > names.length) throw new RangeError('Jumlah kelompok tidak valid.');
  let nextUint32;
  if (seed.trim()) nextUint32 = seededRandom(seed.trim());
  else {
    if (!cryptoSource?.getRandomValues) throw new Error('Sumber acak aman tidak tersedia di browser ini.');
    const buffer = new Uint32Array(1); nextUint32 = () => { cryptoSource.getRandomValues(buffer); return buffer[0]; };
  }
  const shuffled = [...names];
  for (let i = shuffled.length - 1; i > 0; i -= 1) { const j = randomIndex(i + 1, nextUint32); [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]]; }
  const groups = Array.from({ length: groupCount }, () => []);
  shuffled.forEach((name, index) => groups[index % groupCount].push(name));
  return groups;
}
export function encodeGroupsCsv(groups) {
  return ['kelompok,nama', ...groups.flatMap((members, index) => members.map((name) => `${index + 1},"${String(name).replace(/"/g, '""')}"`))].join('\n');
}
