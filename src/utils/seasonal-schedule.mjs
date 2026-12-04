export const seasonalThemeIds = [
  'default', 'christmas', 'newyear', 'islamic', 'imlek', 'nyepi', 'eid',
  'christian', 'labour', 'buddhist', 'national',
];

export const seasonalEvents = [
  { date: '2027-01-01', theme: 'newyear', label: 'Tahun Baru 2027' },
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

const specialWindows = seasonalEvents.map((event) => {
  const eventDay = Date.parse(`${event.date}T00:00:00Z`);
  return { ...event, eventDay, start: eventDay - 2 * 86400000, end: eventDay + 86400000 };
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
  const today = Date.parse(`${getJakartaDate(date)}T00:00:00Z`);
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

  // Keep the existing 2026 festive season outside the more specific 2027 event windows.
  const christmasStart = Date.parse('2026-12-01T00:00:00Z');
  const christmasEnd = Date.parse('2026-12-28T00:00:00Z');
  if (today >= christmasStart && today <= christmasEnd) return 'christmas';
  const newYearStart = Date.parse('2026-12-29T00:00:00Z');
  const newYearEnd = Date.parse('2027-01-10T00:00:00Z');
  if (today >= newYearStart && today <= newYearEnd) return 'newyear';
  return 'default';
}
