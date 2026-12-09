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
    if (!MENSTRUAL_DAILY_FLOW.includes(item.flow) || !Array.isArray(item.symptoms) || item.symptoms.length > 12 || item.symptoms.some((symptom) => typeof symptom !== 'string' || symptom.length > 60)) throw new Error('Intensitas atau gejala catatan harian haid tidak valid.');
    if (typeof item.note !== 'string' || item.note.length > 1000) throw new Error('Catatan harian haid melebihi batas.');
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
