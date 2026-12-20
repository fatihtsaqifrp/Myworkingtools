export const MENSTRUAL_DAILY_FLOW = ['Tidak ada', 'Bercak', 'Ringan', 'Sedang', 'Deras'];
export const MENSTRUAL_SYMPTOMS = ['Kram', 'Nyeri payudara', 'Sakit kepala', 'Mood berubah', 'Kelelahan', 'Nyeri punggung', 'Mual', 'Kembung'];
export const PAD_CHECK_INTERVAL = 3 * 60 * 60 * 1000;

export function isPainScore(value) {
  return Number.isInteger(value) && value >= 0 && value <= 10;
}

export function hasRapidFullPads(changes, dayChanges) {
  if (!dayChanges.some(({ full }) => full)) return false;
  const selected = new Set(dayChanges.map(({ time }) => time));
  const ordered = [...changes].sort((a, b) => a.time.localeCompare(b.time));
  let fast = 0;
  return ordered.some((change, index) => {
    const previous = ordered[index - 1];
    const elapsed = previous ? Date.parse(change.time) - Date.parse(previous.time) : 0;
    fast = change.full && elapsed > 0 && elapsed <= 60 * 60 * 1000 ? fast + 1 : 0;
    return fast >= 2 && selected.has(change.time);
  });
}

function validDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T12:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function validateMenstrualDailyLogs(value) {
  if (!Array.isArray(value) || value.length > 2000) throw new Error('Daftar catatan harian haid tidak valid.');
  const dates = new Set();
  for (const item of value) {
    if (!item || typeof item !== 'object' || Array.isArray(item) || !validDate(item.date) || dates.has(item.date)) throw new Error('Tanggal catatan harian haid tidak valid atau duplikat.');
    if ((item.flowRecorded !== undefined && typeof item.flowRecorded !== "boolean") || !MENSTRUAL_DAILY_FLOW.includes(item.flow) || !Array.isArray(item.symptoms) || item.symptoms.length > 12 || item.symptoms.some((symptom) => typeof symptom !== 'string' || symptom.length > 60)) throw new Error('Intensitas atau gejala catatan harian haid tidak valid.');
    if (typeof item.note !== 'string' || item.note.length > 1000) throw new Error('Catatan harian haid melebihi batas.');
    for (const [key, field] of Object.entries(WELLBEING)) {
      if (item[key] !== undefined && !field.options.includes(item[key])) throw new Error(field.label + ' tidak valid.');
    }
    if (item.pain !== undefined && !isPainScore(item.pain)) throw new Error('Skala nyeri harus 0–10.');
    if (item.padChanges !== undefined) {
      if (!Array.isArray(item.padChanges) || item.padChanges.length > 144 || item.padChanges.some((change) => {
        if (!change || typeof change.full !== 'boolean' || typeof change.time !== 'string') return true;
        const time = new Date(change.time);
        return !Number.isFinite(time.getTime()) || time.toISOString() !== change.time;
      }) || new Set(item.padChanges.map((change) => change.time)).size !== item.padChanges.length) {
        throw new Error('Riwayat ganti pembalut tidak valid atau melebihi 144 catatan per hari.');
      }
    }
    dates.add(item.date);
  }
  return value;
}

export function parseMenstrualDailyLogs(raw) {
  try { return validateMenstrualDailyLogs(JSON.parse(raw)); } catch { return []; }
}

// Keep raw inputs editable. A stop cuts each covering range, so deleting
// the stop restores the original dates without rewriting either source.
export function menstrualTimeline(entries, logs) {
  const recorded = logs.filter(log => log.flowRecorded !== false);
  const stops = recorded.filter(log => log.flow === 'Tidak ada').map(log => log.date).sort();
  const shift = (date, days) => new Date(Date.parse(date) + days * 86400000).toISOString().slice(0, 10);
  const ranges = entries.filter(entry => validDate(entry.startDate) && validDate(entry.endDate))
    .map(({ startDate, endDate, flow }) => {
      const stop = stops.find(date => date >= startDate && date <= endDate);
      return { startDate, endDate: stop ? shift(stop, -1) : endDate, flow };
    }).filter(range => range.startDate <= range.endDate)
    .sort((a, b) => a.startDate.localeCompare(b.startDate));
  const daily = new Map(recorded.map(log => [log.date, log.flow]));
  const latestFirst = [...ranges].reverse();
  const flowOn = date => daily.get(date) ?? latestFirst.find(range => range.startDate <= date && date <= range.endDate)?.flow;
  const spans = [
    ...ranges.map(({ startDate, endDate }) => ({ startDate, endDate, finished: true })),
    ...recorded.filter(log => log.flow !== 'Tidak ada').map(log => ({
      startDate: log.date, endDate: log.date, finished: false, spotting: log.flow === 'Bercak',
    })),
  ].sort((a, b) => a.startDate.localeCompare(b.startDate));
  const periods = [];
  for (const span of spans) {
    const last = periods.at(-1);
    if (!last || span.startDate > shift(last.endDate, 1)) {
      // Spotting can extend a period but cannot establish a new start alone.
      if (!span.spotting) periods.push({ startDate: span.startDate, endDate: span.endDate, finished: span.finished });
    } else if (span.endDate > last.endDate) {
      last.endDate = span.endDate;
      last.finished = span.finished;
    }
  }
  for (const period of periods) {
    if (daily.get(shift(period.endDate, 1)) === 'Tidak ada') period.finished = true;
  }
  return { periods, flowOn };
}

export const WELLBEING = {
  mood: { label: 'Suasana hati', options: ['Tenang', 'Senang', 'Cemas', 'Sedih', 'Sensitif', 'Kesal'] },
  energy: { label: 'Energi', options: ['Rendah', 'Sedang', 'Tinggi'] },
  sleep: { label: 'Kualitas tidur', options: ['Kurang', 'Cukup', 'Baik'] },
};

export function dailyInsights(logs, start, end) {
  const days = logs.filter(log => log.date >= start && log.date <= end);
  const pain = days.flatMap(day => day.pain === undefined ? [] : [day.pain]);
  const counts = values => {
    const totals = new Map();
    for (const value of values) totals.set(value, (totals.get(value) ?? 0) + 1);
    return [...totals].sort((a, b) => b[1] - a[1]);
  };
  return {
    days,
    painDays: pain.length,
    meanPain: pain.length ? pain.reduce((sum, n) => sum + n, 0) / pain.length : null,
    maxPain: pain.length ? Math.max(...pain) : null,
    changes: days.reduce((sum, day) => sum + (day.padChanges?.length ?? 0), 0),
    symptoms: counts(days.flatMap(day => [...new Set(day.symptoms)])),
    wellbeing: Object.entries(WELLBEING).map(([key, field]) => ({
      label: field.label, counts: counts(days.map(day => day[key]).filter(Boolean)),
    })),
  };
}

// One local-time event, deliberately separate from the private history export.
export function cycleReminder(date) {
  if (!validDate(date)) throw new Error('Tanggal pengingat tidak valid.');
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
  const day = date.replaceAll('-', '');
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//FWT//Reminder//ID', 'BEGIN:VEVENT',
    `UID:check-in-${day}@fatihworkingtools.local`, `DTSTAMP:${stamp}`,
    `DTSTART:${day}T090000`, 'DURATION:PT10M', 'SUMMARY:Cek catatan pribadi',
    'BEGIN:VALARM', 'ACTION:DISPLAY', 'TRIGGER:PT0M', 'DESCRIPTION:Cek catatan pribadi',
    'END:VALARM', 'END:VEVENT', 'END:VCALENDAR', '',
  ].join('\r\n');
}
