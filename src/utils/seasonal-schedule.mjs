export const seasonalThemeIds = [
  'default', 'mothers-day', 'christmas', 'newyear', 'islamic', 'ramadan', 'imlek', 'nyepi', 'eid',
  'christian', 'labour', 'buddhist', 'national',
];

export const seasonalEvents = [
  { date: '2027-01-01', theme: 'newyear', label: 'Tahun Baru 2027' },
  { date: '2027-02-08', theme: 'ramadan', label: 'Awal Puasa Ramadan 1448 H' },
  { date: '2027-01-05', theme: 'islamic', label: 'Isra Mikraj 1448 H' },
  { date: '2027-02-06', theme: 'imlek', label: 'Tahun Baru Imlek 2578' },
  { date: '2027-03-08', theme: 'nyepi', label: 'Hari Suci Nyepi 1949 Saka' },
  { date: '2027-03-10', theme: 'eid', label: 'Idulfitri 1448 H' },
  { date: '2027-03-11', theme: 'eid', label: 'Idulfitri 1448 H' },
  { date: '2027-03-26', theme: 'christian', label: 'Wafat Yesus Kristus' },
  { date: '2027-03-28', theme: 'christian', label: 'Paskah' },
  { date: '2027-05-01', theme: 'labour', label: 'Hari Buruh Internasional' },
  { date: '2027-05-06', theme: 'christian', label: 'Kenaikan Yesus Kristus' },
  { date: '2027-05-17', theme: 'eid', label: 'Iduladha 1448 H' },
  { date: '2027-05-20', theme: 'buddhist', label: 'Hari Raya Waisak 2571 BE' },
  { date: '2027-06-01', theme: 'national', label: 'Hari Lahir Pancasila' },
  { date: '2027-06-06', theme: 'islamic', label: 'Tahun Baru Islam 1449 H' },
  { date: '2027-08-15', theme: 'islamic', label: 'Maulid Nabi Muhammad SAW' },
  { date: '2027-08-17', theme: 'national', label: 'Hari Kemerdekaan RI' },
  { date: '2027-12-25', theme: 'christmas', label: 'Kelahiran Yesus Kristus' },
  { date: '2027-12-26', theme: 'islamic', label: 'Isra Mikraj 1449 H' },
];

// Calculate future Ramadan dates using the browser/runtime's Umm al-Qura calendar.
// Format each candidate at midday in Jakarta to avoid date-boundary shifts.
const hijriDate = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', {
  timeZone: 'Asia/Jakarta', year: 'numeric', month: 'long', day: 'numeric',
});
for (let year = 2028; year <= 2050; year += 1) {
  const start = Date.UTC(year, 0, 1);
  const end = Date.UTC(year + 1, 0, 1);
  for (let day = start; day < end; day += 86400000) {
    const candidate = new Date(day + 12 * 3600000);
    const parts = Object.fromEntries(hijriDate.formatToParts(candidate).map(({ type, value }) => [type, value]));
    if (parts.month === 'Ramadan' && parts.day === '1') {
      const date = new Date(day).toISOString().slice(0, 10);
      seasonalEvents.push({ date, theme: 'ramadan', label: `Awal Puasa Ramadan ${parts.year} H` });
    }
  }
}

const specialWindows = seasonalEvents.map((event) => {
  const eventDay = Date.parse(`${event.date}T00:00:00Z`);
  return { ...event, eventDay, start: eventDay - 2 * 86400000, end: eventDay + (event.theme === 'ramadan' ? 2 : 1) * 86400000 };
});

export function getJakartaDate(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${values.year}-${values.month}-${values.day}`;
}

export function getScheduledSeasonalTheme(date = new Date()) {
  const jakartaDate = getJakartaDate(date);
  const monthDay = jakartaDate.slice(5);
  // Hari Ibu takes precedence throughout H-2 to H+1, including Christmas overlap.
  if (monthDay >= '12-20' && monthDay <= '12-23') return 'mothers-day';
  if (monthDay === '12-24') return 'christmas';
  const today = Date.parse(`${jakartaDate}T00:00:00Z`);
  const active = specialWindows
    .filter(({ start, end }) => today >= start && today <= end)
    .sort((a, b) => {
      const distanceA = Math.abs(a.eventDay - today);
      const distanceB = Math.abs(b.eventDay - today);
      if (distanceA !== distanceB) return distanceA - distanceB;
      // At an equal distance, switch toward the upcoming event.
      const upcomingA = a.eventDay >= today ? 0 : 1;
      const upcomingB = b.eventDay >= today ? 0 : 1;
      return upcomingA - upcomingB || a.eventDay - b.eventDay;
    });
  if (active.length) return active[0].theme;

  // Annual Christmas fallback outside the more specific event windows.
  if (monthDay >= '12-01' && monthDay <= '12-28') return 'christmas';
  const newYearStart = Date.parse('2026-12-29T00:00:00Z');
  const newYearEnd = Date.parse('2027-01-10T00:00:00Z');
  if (today >= newYearStart && today <= newYearEnd) return 'newyear';
  return 'default';
}
