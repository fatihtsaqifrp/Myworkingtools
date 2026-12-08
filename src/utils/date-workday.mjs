const DAY_MS = 86_400_000;
export function parseCalendarDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value))) throw new TypeError('Tanggal harus berformat YYYY-MM-DD.');
  const [year, month, day] = value.split('-').map(Number); const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) throw new TypeError('Tanggal kalender tidak valid.');
  return date;
}
export function dateDifference(start, end) { const a = parseCalendarDate(start).getTime(); const b = parseCalendarDate(end).getTime(); const delta = Math.trunc((b - a) / DAY_MS); return { days: Math.abs(delta), direction: Math.sign(delta) }; }
function validateWorkdayOptions({ weekends = [0, 6], holidays = [] }) {
  const weekendSet = [...new Set(weekends)];
  if (weekendSet.some((day) => !Number.isInteger(day) || day < 0 || day > 6) || weekendSet.length === 7) throw new RangeError('Konfigurasi akhir pekan tidak valid.');
  const holidaySet = new Set(holidays); for (const date of holidaySet) parseCalendarDate(date);
  return { weekendSet, holidaySet };
}
function isWorking(date, weekends, holidays) { return !weekends.includes(date.getUTCDay()) && !holidays.has(date.toISOString().slice(0, 10)); }
export function addBusinessDays(start, amount, { weekends = [0, 6], holidays = [] } = {}) {
  parseCalendarDate(start);
  if (!Number.isInteger(amount) || Math.abs(amount) > 100_000) throw new RangeError('Jumlah hari kerja harus berupa bilangan bulat dalam batas.');
  const { weekendSet, holidaySet } = validateWorkdayOptions({ weekends, holidays });
  const date = parseCalendarDate(start); const step = amount < 0 ? -1 : 1; let remaining = Math.abs(amount); let searched = 0;
  while (remaining > 0) {
    date.setUTCDate(date.getUTCDate() + step); searched += 1;
    if (searched > Math.abs(amount) * 7 + 14) throw new RangeError('Tidak dapat menemukan hari kerja dalam batas pencarian.');
    if (isWorking(date, weekendSet, holidaySet)) remaining -= 1;
  }
  return date.toISOString().slice(0, 10);
}
export function countBusinessDaysInclusive(start, end, { weekends = [0, 6], holidays = [] } = {}) {
  const first = parseCalendarDate(start); const last = parseCalendarDate(end); const direction = first <= last ? 1 : -1; const current = new Date(first); const { weekendSet, holidaySet } = validateWorkdayOptions({ weekends, holidays }); let count = 0;
  for (let steps = 0; steps <= 366_000; steps += 1) {
    if (!weekendSet.includes(current.getUTCDay()) && !holidaySet.has(current.toISOString().slice(0, 10))) count += 1;
    if (current.getTime() === last.getTime()) return count;
    current.setUTCDate(current.getUTCDate() + direction);
  }
  throw new RangeError('Rentang tanggal terlalu panjang.');
}
