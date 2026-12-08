const DAY_MS = 86_400_000;

function calendarDate(year, month, day) {
  const date = new Date(0);
  date.setUTCHours(0, 0, 0, 0);
  date.setUTCFullYear(year, month - 1, day);
  return date;
}

export function parseCalendarDate(value) {
  const match = typeof value === 'string' && /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) throw new Error('Tanggal harus berformat YYYY-MM-DD.');
  const [, rawYear, rawMonth, rawDay] = match;
  const year = Number(rawYear); const month = Number(rawMonth); const day = Number(rawDay);
  const date = calendarDate(year, month, day);
  if (year < 1 || date.getUTCFullYear() !== year || date.getUTCMonth() + 1 !== month || date.getUTCDate() !== day) throw new Error('Tanggal tidak valid.');
  return { year, month, day, time: date.getTime() };
}

function dateWithClampedDay(year, month, day) {
  const lastDay = new Date(calendarDate(year, month + 1, 0)).getUTCDate();
  return { year, month, day: Math.min(day, lastDay), time: calendarDate(year, month, Math.min(day, lastDay)).getTime() };
}

function addYears(date, years) { return dateWithClampedDay(date.year + years, date.month, date.day); }
function addMonths(date, count) {
  const index = date.year * 12 + (date.month - 1) + count;
  const year = Math.floor(index / 12); const month = index - year * 12 + 1;
  return dateWithClampedDay(year, month, date.day);
}
function compareDate(left, right) { return left.time - right.time; }
function isoDate(date) { return `${String(date.year).padStart(4, '0')}-${String(date.month).padStart(2, '0')}-${String(date.day).padStart(2, '0')}`; }

export function calculateAge(birthDate, referenceDate) {
  const birth = parseCalendarDate(birthDate);
  const reference = parseCalendarDate(referenceDate);
  if (compareDate(birth, reference) > 0) throw new Error('Tanggal lahir tidak boleh setelah tanggal acuan.');

  let years = reference.year - birth.year;
  if (compareDate(addYears(birth, years), reference) > 0) years -= 1;
  const yearAnchor = addYears(birth, years);
  let months = (reference.year - yearAnchor.year) * 12 + reference.month - yearAnchor.month;
  if (compareDate(addMonths(yearAnchor, months), reference) > 0) months -= 1;
  const monthAnchor = addMonths(yearAnchor, months);
  const days = Math.floor((reference.time - monthAnchor.time) / DAY_MS);

  let nextBirthday = dateWithClampedDay(reference.year, birth.month, birth.day);
  if (compareDate(nextBirthday, reference) < 0) nextBirthday = dateWithClampedDay(reference.year + 1, birth.month, birth.day);
  const daysUntilBirthday = Math.floor((nextBirthday.time - reference.time) / DAY_MS);
  return {
    years,
    months,
    days,
    totalDays: Math.floor((reference.time - birth.time) / DAY_MS),
    nextBirthday: isoDate(nextBirthday),
    daysUntilBirthday,
  };
}
