const seasonalWindows = [
  { start: '2026-12-01', end: '2026-12-28', theme: 'christmas' },
  { start: '2026-12-29', end: '2027-01-10', theme: 'newyear' },
];

export function getScheduledSeasonalTheme(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  const localDate = `${values.year}-${values.month}-${values.day}`;
  return seasonalWindows.find(({ start, end }) => localDate >= start && localDate <= end)?.theme ?? 'default';
}
