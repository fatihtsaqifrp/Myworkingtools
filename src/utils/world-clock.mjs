const DEFAULT_ZONES = ['Asia/Jakarta', 'Europe/London', 'America/New_York', 'Asia/Tokyo'];

export function assertTimeZone(timeZone) {
  try { new Intl.DateTimeFormat('en-US', { timeZone }).format(0); return timeZone; }
  catch { throw new RangeError('Zona waktu IANA tidak dikenali.'); }
}

function partsAt(date, timeZone) {
  return Object.fromEntries(new Intl.DateTimeFormat('en-CA', {
    timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
  }).formatToParts(date).filter((part) => part.type !== 'literal').map(({ type, value }) => [type, Number(value)]));
}

function sameMinute(a, b) { return a.year === b.year && a.month === b.month && a.day === b.day && a.hour === b.hour && a.minute === b.minute; }

export function wallTimeToInstant(localDateTime, timeZone) {
  assertTimeZone(timeZone);
  const match = String(localDateTime).match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/);
  if (!match) throw new TypeError('Tanggal dan waktu tidak valid.');
  const desired = { year: +match[1], month: +match[2], day: +match[3], hour: +match[4], minute: +match[5] };
  const base = new Date(Date.UTC(desired.year, desired.month - 1, desired.day, desired.hour, desired.minute));
  const [year, month, day, hour, minute] = [base.getUTCFullYear(), base.getUTCMonth() + 1, base.getUTCDate(), base.getUTCHours(), base.getUTCMinutes()];
  if (year !== desired.year || month !== desired.month || day !== desired.day || hour !== desired.hour || minute !== desired.minute) throw new TypeError('Tanggal dan waktu tidak valid.');
  const candidates = [];
  const start = base.getTime() - 15 * 60 * 60 * 1000;
  for (let offset = 0; offset <= 30 * 60; offset += 15) {
    const candidate = new Date(start + offset * 60 * 1000);
    if (sameMinute(partsAt(candidate, timeZone), desired)) candidates.push(candidate);
  }
  if (!candidates.length) throw new RangeError('Jam lokal ini tidak ada karena perubahan waktu musiman.');
  return { instant: candidates[0], ambiguous: candidates.length > 1 };
}

export function getWorldTimes(instant = new Date(), zones = DEFAULT_ZONES, locale = 'id-ID') {
  return zones.map((timeZone) => {
    assertTimeZone(timeZone);
    return {
      timeZone,
      label: new Intl.DateTimeFormat(locale, { timeZone, dateStyle: 'full', timeStyle: 'long' }).format(instant),
      short: new Intl.DateTimeFormat(locale, { timeZone, dateStyle: 'medium', timeStyle: 'short' }).format(instant),
    };
  });
}

export { DEFAULT_ZONES };
