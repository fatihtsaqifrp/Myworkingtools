export const MENSTRUAL_DAILY_FLOW = ['Tidak ada', 'Bercak', 'Ringan', 'Sedang', 'Deras'];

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
    dates.add(item.date);
  }
  return value;
}

export function parseMenstrualDailyLogs(raw) {
  try { return validateMenstrualDailyLogs(JSON.parse(raw)); } catch { return []; }
}
