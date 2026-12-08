export function convertEpoch(value, unit = 'auto') {
  const raw = String(value).trim();
  if (!/^\d{1,16}$/.test(raw)) throw new TypeError('Masukkan epoch berupa angka positif.');
  const numeric = Number(raw);
  const milliseconds = unit === 'seconds' || (unit === 'auto' && raw.length <= 10) ? numeric * 1000 : numeric;
  const date = new Date(milliseconds);
  if (!Number.isFinite(date.getTime())) throw new RangeError('Epoch berada di luar rentang tanggal.');
  return { milliseconds: date.getTime(), seconds: Math.floor(date.getTime() / 1000), iso: date.toISOString() };
}

export function makeUuids(count = 1) {
  if (!Number.isInteger(count) || count < 1 || count > 500) throw new RangeError('Jumlah UUID harus 1 sampai 500.');
  if (!globalThis.crypto?.getRandomValues) throw new Error('Sumber angka acak aman tidak tersedia.');
  return Array.from({ length: count }, () => {
    if (globalThis.crypto.randomUUID) return globalThis.crypto.randomUUID();
    const bytes = globalThis.crypto.getRandomValues(new Uint8Array(16));
    bytes[6] = (bytes[6] & 0x0f) | 0x40; bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = [...bytes].map((n) => n.toString(16).padStart(2, '0')).join('');
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  });
}

function parseField(source, min, max, { sunday = false } = {}) {
  const values = new Set();
  for (const part of source.split(',')) {
    const [base, stepRaw] = part.split('/');
    if (stepRaw && (!/^\d+$/.test(stepRaw) || Number(stepRaw) < 1)) throw new TypeError('Langkah cron tidak valid.');
    const step = Number(stepRaw ?? 1);
    let start; let end;
    if (base === '*') { start = min; end = max; }
    else if (base.includes('-')) {
      const pair = base.split('-');
      if (pair.length !== 2 || !pair.every((n) => /^\d+$/.test(n))) throw new TypeError('Rentang cron tidak valid.');
      [start, end] = pair.map(Number);
    } else {
      if (!/^\d+$/.test(base)) throw new TypeError('Kolom cron tidak valid.');
      start = Number(base); end = stepRaw ? max : start;
    }
    if (start < min || end > max || start > end) throw new TypeError(`Nilai cron harus ${min}–${max}.`);
    for (let n = start; n <= end; n += step) values.add(sunday && n === 7 ? 0 : n);
  }
  return { values, wildcard: source === '*' };
}

export function parseCron(expression, { from = new Date(), limit = 5, maxYears = 5 } = {}) {
  const fields = String(expression).trim().split(/\s+/);
  if (fields.length !== 5) throw new TypeError('Cron harus terdiri dari lima kolom: menit jam tanggal bulan hari.');
  if (!Number.isInteger(limit) || limit < 1 || limit > 5) throw new RangeError('Jumlah jadwal maksimal lima.');
  const minute = parseField(fields[0], 0, 59);
  const hour = parseField(fields[1], 0, 23);
  const day = parseField(fields[2], 1, 31);
  const month = parseField(fields[3], 1, 12);
  const weekday = parseField(fields[4], 0, 7, { sunday: true });
  const dates = [];
  const cursor = new Date(from.getTime()); cursor.setSeconds(0, 0); cursor.setMinutes(cursor.getMinutes() + 1);
  const end = new Date(cursor.getTime()); end.setFullYear(end.getFullYear() + maxYears);
  const dayMatches = (date) => {
    const dom = day.values.has(date.getDate()); const dow = weekday.values.has(date.getDay());
    return day.wildcard || weekday.wildcard ? dom && dow : dom || dow;
  };
  while (cursor < end && dates.length < limit) {
    if (minute.values.has(cursor.getMinutes()) && hour.values.has(cursor.getHours()) && month.values.has(cursor.getMonth() + 1) && dayMatches(cursor)) dates.push(new Date(cursor));
    cursor.setMinutes(cursor.getMinutes() + 1);
  }
  if (dates.length < limit) throw new RangeError('Tidak ditemukan cukup jadwal dalam lima tahun ke depan.');
  return dates;
}
