import { useEffect, useMemo, useRef, useState } from 'react';
import { Activity, ArrowLeft, ArrowRight, CalendarDays, Download, FileUp, Pencil, Plus, Trash2 } from 'lucide-react';
import { cycleReport } from '../../utils/menstrual-report';
import { WELLBEING, type WellbeingKey, dailyInsights, cycleReminder, menstrualTimeline, hasRapidFullPads, MENSTRUAL_DAILY_FLOW, MENSTRUAL_SYMPTOMS, parseMenstrualDailyLogs, validateMenstrualDailyLogs, type MenstrualDailyFlow, type MenstrualDailyLog, type PadChange } from '../../utils/menstrual-daily.mjs';
import { MenstrualCare, PadTracker } from './MenstrualCare';

const sections = ['Harian', 'Kalender', 'Riwayat', 'Analisis', 'Laporan'] as const;
const wellbeingKeys = Object.keys(WELLBEING) as WellbeingKey[];

function downloadFile(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = name;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

type Flow = 'Ringan' | 'Sedang' | 'Deras';
type CycleEntry = { id: string; startDate: string; endDate: string; flow: Flow; symptoms: string[]; note: string; calendarUid?: string };
type CalendarEvent = { uid: string; start: string; end: string; summary: string; description: string };

const STORAGE_KEY = 'fatihworkingtools:menstrual-tracker:v1';
const DAILY_STORAGE_KEY = 'fwt.menstrual-daily.v1';
const flowColor: Record<MenstrualDailyFlow, string> = {
  'Tidak ada': '', Bercak: 'bg-rose-200 text-rose-900', Ringan: 'bg-rose-300 text-rose-950',
  Sedang: 'bg-rose-500 text-white', Deras: 'bg-rose-700 text-white',
};
const SYMPTOMS = MENSTRUAL_SYMPTOMS.slice(0, 5);
const EMPTY_DAILY: Omit<MenstrualDailyLog, 'date'> = { flowRecorded: false, flow: 'Tidak ada', symptoms: [], note: '' };
const EMPTY_PAD_CHANGES: PadChange[] = [];
const createId = () => globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;
const todayISO = () => { const date = new Date(); return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`; };
const isoDate = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
const dateFromISO = (value: string) => new Date(`${value}T12:00:00`);
const addDays = (value: string, days: number) => { const date = dateFromISO(value); date.setDate(date.getDate() + days); return isoDate(date); };
const dayDiff = (start: string, end: string) => Math.round((Date.parse(`${end}T00:00:00Z`) - Date.parse(`${start}T00:00:00Z`)) / 86400000);
const dateLabel = (value: string) => new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }).format(dateFromISO(value));
const periodDays = (entry: Pick<CycleEntry, 'startDate' | 'endDate'>) => Math.max(1, dayDiff(entry.startDate, entry.endDate) + 1);

function loadEntries(): CycleEntry[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is CycleEntry => item && typeof item.id === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(item.startDate) && /^\d{4}-\d{2}-\d{2}$/.test(item.endDate) && item.endDate >= item.startDate && ['Ringan', 'Sedang', 'Deras'].includes(item.flow) && Array.isArray(item.symptoms) && typeof item.note === 'string').sort((a, b) => a.startDate.localeCompare(b.startDate));
  } catch { return []; }
}

function escapeIcs(value: string) { return value.replace(/\\/g, '\\\\').replace(/\r\n?|\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;'); }
function foldIcsLine(line: string) {
  const chunks: string[] = []; let current = ''; let bytes = 0;
  for (const char of line) { const size = new TextEncoder().encode(char).length; if (bytes + size > 74) { chunks.push(current); current = ' '; bytes = 1; } current += char; bytes += size; }
  chunks.push(current); return chunks.join('\r\n');
}
function dateForIcs(value: string) { return value.replaceAll('-', ''); }
function buildCalendar(entries: CycleEntry[], dailyLogs: MenstrualDailyLog[], includeHistory: boolean, includePrediction: boolean, prediction: { nextStart: string; duration: number; ovulation: string | null } | null) {
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const events: CalendarEvent[] = [];
  if (includeHistory) entries.forEach((entry) => {
    const duration = periodDays(entry); const symptoms = entry.symptoms.join(', ') || 'Tidak dicatat';
    const description = [`Intensitas aliran: ${entry.flow}`, `Gejala: ${symptoms}`, entry.note ? `Catatan: ${entry.note}` : ''].filter(Boolean).join('\n');
    events.push({ uid: entry.calendarUid || `${entry.id}@fatihworkingtools.local`, start: entry.startDate, end: addDays(entry.endDate, 1), summary: `[Haid] Hari ke-1–${duration}`, description });
  });
  if (includeHistory) dailyLogs.forEach((log) => {
    const description = [
      'Catatan harian: ya', `Intensitas aliran: ${log.flowRecorded === false ? 'Belum dicatat' : log.flow}`, `Gejala: ${log.symptoms.join(', ') || 'Tidak dicatat'}`,
      ...wellbeingKeys.map(key => log[key] ? `${WELLBEING[key].label}: ${log[key]}` : ''),
      log.pain !== undefined ? `Skala nyeri: ${log.pain}` : '',
      log.padChanges?.length ? `Ganti pembalut: ${JSON.stringify(log.padChanges)}` : '',
      log.note ? `Catatan: ${log.note}` : '',
    ].filter(Boolean).join('\n');
    events.push({ uid: `catatan-harian-${log.date}@fatihworkingtools.local`, start: log.date, end: addDays(log.date, 1), summary: `[Catatan haid harian] ${log.flowRecorded === false ? 'Belum dicatat' : log.flow}`, description });
  });
  if (includePrediction && prediction) {
    const end = addDays(prediction.nextStart, prediction.duration);
    events.push({ uid: `prediksi-${prediction.nextStart}@fatihworkingtools.local`, start: prediction.nextStart, end, summary: '[Prediksi haid] Perkiraan mulai', description: 'Perkiraan berdasarkan rata-rata siklus yang tercatat. Tanggal dapat berubah.' });
    if (prediction.ovulation) {
      const ovEnd = addDays(prediction.ovulation, 1);
      events.push({ uid: `ovulasi-${prediction.ovulation}@fatihworkingtools.local`, start: prediction.ovulation, end: ovEnd, summary: '[Perkiraan ovulasi]', description: 'Perkiraan kalender, bukan metode kontrasepsi.' });
      events.push({ uid: `subur-${addDays(prediction.ovulation, -5)}@fatihworkingtools.local`, start: addDays(prediction.ovulation, -5), end: addDays(prediction.ovulation, 2), summary: '[Perkiraan masa subur]', description: 'Jendela perkiraan kalender; bukan metode kontrasepsi.' });
    }
  }
  const lines = ['BEGIN:VCALENDAR', 'PRODID:-//fatihworkingtools//Pelacak Siklus Menstruasi//ID', 'VERSION:2.0', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'];
  events.forEach((event) => lines.push('BEGIN:VEVENT', `UID:${escapeIcs(event.uid)}`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${dateForIcs(event.start)}`, `DTEND;VALUE=DATE:${dateForIcs(event.end)}`, `SUMMARY:${escapeIcs(event.summary)}`, `DESCRIPTION:${escapeIcs(event.description)}`, 'END:VEVENT'));
  lines.push('END:VCALENDAR'); return `${lines.map(foldIcsLine).join('\r\n')}\r\n`;
}
function unescapeIcs(value: string) { return value.replace(/\\([n,;\\])/gi, (_, escaped: string) => escaped.toLowerCase() === 'n' ? '\n' : escaped); }
function parseIcsDate(value: string) {
  const normalized = value.trim();
  if (/^\d{8}/.test(normalized)) return `${normalized.slice(0, 4)}-${normalized.slice(4, 6)}-${normalized.slice(6, 8)}`;
  if (/^\d{4}-\d{2}-\d{2}/.test(normalized)) return normalized.slice(0, 10);
  return '';
}
function parseCalendar(text: string): CalendarEvent[] {
  const unfolded = text.replace(/\r?\n[ \t]/g, '').split(/\r?\n/); const output: CalendarEvent[] = []; let event: Partial<CalendarEvent> | null = null;
  for (const line of unfolded) {
    if (line === 'BEGIN:VEVENT') { event = {}; continue; }
    if (line === 'END:VEVENT') { if (event?.start && event.summary) output.push({ uid: event.uid || '', start: event.start, end: event.end || addDays(event.start, 1), summary: event.summary, description: event.description || '' }); event = null; continue; }
    if (!event) continue;
    const colon = line.indexOf(':'); if (colon < 0) continue;
    const key = line.slice(0, colon).split(';')[0].toUpperCase(); const value = line.slice(colon + 1);
    if (key === 'UID') event.uid = unescapeIcs(value);
    if (key === 'DTSTART') event.start = parseIcsDate(value);
    if (key === 'DTEND') event.end = parseIcsDate(value);
    if (key === 'SUMMARY') event.summary = unescapeIcs(value);
    if (key === 'DESCRIPTION') event.description = unescapeIcs(value);
  }
  return output.filter((event) => event.start && event.end > event.start && event.summary);
}

function StatCard({ title, value, note, tone = 'blue' }: { title: string; value: string; note?: string; tone?: 'blue' | 'green' | 'amber' }) {
  const palette = { blue: 'border-blue-100 bg-blue-50', green: 'border-emerald-100 bg-emerald-50', amber: 'border-amber-100 bg-amber-50' };
  return <div className={`rounded-xl border p-3 ${palette[tone]}`}><p className="text-xs text-slate-500">{title}</p><p className="mt-1 text-lg font-semibold text-slate-900">{value}</p>{note && <p className="mt-1 text-[11px] leading-4 text-slate-500">{note}</p>}</div>;
}

export function MenstrualTrackerTool() {
  const [section, setSection] = useState<typeof sections[number]>('Harian');
  const [windowDays, setWindowDays] = useState(90);
  const [lead, setLead] = useState(2);
  const [makingReport, setMakingReport] = useState(false);
  const [entries, setEntries] = useState<CycleEntry[]>(loadEntries);
  const [dailyLogs, setDailyLogs] = useState<MenstrualDailyLog[]>(() => {
    try { return parseMenstrualDailyLogs(localStorage.getItem(DAILY_STORAGE_KEY) || '[]'); } catch { return []; }
  });
  const [today, setToday] = useState(todayISO);
  const [dailyDate, setDailyDate] = useState(today);
  const [dailyDraft, setDailyDraft] = useState(() => dailyLogs.find((log) => log.date === today) ?? EMPTY_DAILY);
  const { symptoms: dailySymptoms, note: dailyNote, pain: dailyPain } = dailyDraft;
  const [startDate, setStartDate] = useState(todayISO()); const [endDate, setEndDate] = useState(todayISO()); const [flow, setFlow] = useState<Flow>('Sedang'); const [symptoms, setSymptoms] = useState<string[]>([]); const [note, setNote] = useState(''); const [editingId, setEditingId] = useState('');
  const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1)); const [message, setMessage] = useState(''); const [error, setError] = useState(''); const [includeHistory, setIncludeHistory] = useState(true); const [includePrediction, setIncludePrediction] = useState(true);
  const importRef = useRef<HTMLInputElement>(null); const formRef = useRef<HTMLFormElement>(null);
  const sorted = useMemo(() => [...entries].sort((a, b) => a.startDate.localeCompare(b.startDate)), [entries]);
  const timeline = useMemo(() => menstrualTimeline(sorted, dailyLogs), [sorted, dailyLogs]);
  const { periods, flowOn } = timeline;
  const reportStart = addDays(today, 1 - windowDays);
  const insights = useMemo(() => dailyInsights(dailyLogs, reportStart, today), [dailyLogs, reportStart, today]);
  const reportAvailable = insights.days.length > 0 || periods.some(p => p.startDate <= today && p.endDate >= reportStart);
  const exportReport = async () => {
    setMakingReport(true);
    setError('');
    try {
      const blob = await cycleReport(reportStart, today, timeline, insights);
      downloadFile(blob, `ringkasan-${today}.pdf`);
    } catch { setError('PDF belum bisa dibuat. Coba lagi setelah halaman selesai dimuat.'); }
    finally { setMakingReport(false); }
  };
  const dailyFlow = dailyDraft.flowRecorded === false ? flowOn(dailyDate) ?? 'Tidak ada' : dailyDraft.flow;
  // Keep every positive interval, including very short and multi-month cycles, so unusual history remains visible.
  const cycleLengths = useMemo(() => periods.slice(1).map((entry, index) => dayDiff(periods[index].startDate, entry.startDate)).filter((days) => days > 0), [periods]);
  const periodLengths = useMemo(() => periods.filter(period => period.finished).map(periodDays), [periods]);
  const avg = (values: number[]) => values.length ? values.reduce((sum, item) => sum + item, 0) / values.length : 0;
  const averageCycle = avg(cycleLengths); const averagePeriod = avg(periodLengths); const shortestCycle = cycleLengths.length ? Math.min(...cycleLengths) : 0; const longestCycle = cycleLengths.length ? Math.max(...cycleLengths) : 0; const variation = cycleLengths.length ? longestCycle - shortestCycle : 0;
  const cycleOkay = cycleLengths.length > 0 && shortestCycle >= 24 && longestCycle <= 38;
  const durationOkay = periodLengths.length > 0 && periodLengths.every((days) => days >= 2 && days <= 8);
  const variationOkay = variation <= 9;
  const lastEntry = periods.at(-1) ?? null;
  const allowFertilityEstimate = cycleOkay && variationOkay;
  const prediction = lastEntry && averageCycle ? { nextStart: addDays(lastEntry.startDate, Math.round(averageCycle)), duration: Math.max(1, Math.round(averagePeriod)), ovulation: allowFertilityEstimate ? addDays(addDays(lastEntry.startDate, Math.round(averageCycle)), -14) : null } : null;
  const latestStart = periods.filter(period => period.startDate <= today).at(-1)?.startDate;
  const untilNext = prediction ? dayDiff(today, prediction.nextStart) : null;
  const reminderDate = prediction ? addDays(prediction.nextStart, -lead) : '';
  const fertile = prediction?.ovulation ? { start: addDays(prediction.ovulation, -5), end: addDays(prediction.ovulation, 1) } : null;
  const calendarPredictions = useMemo(() => prediction ? Array.from({ length: 12 }, (_, index) => { const start = addDays(prediction.nextStart, Math.round(averageCycle) * index); const ovulation = allowFertilityEstimate ? addDays(start, -14) : null; return { start, end: addDays(start, prediction.duration - 1), ovulation, fertileStart: ovulation ? addDays(ovulation, -5) : '', fertileEnd: ovulation ? addDays(ovulation, 1) : '' }; }) : [], [prediction?.nextStart, prediction?.duration, prediction?.ovulation, averageCycle, allowFertilityEstimate]);
  const longGaps = cycleLengths.filter((days) => days >= 90).length;
  const cycleStatus = !cycleLengths.length ? 'belum cukup data' : longestCycle >= 90 ? 'ada jeda sangat panjang (90 hari atau lebih)' : shortestCycle < 24 && longestCycle > 38 ? 'rentangnya sangat bervariasi: ada yang <24 dan >38 hari' : shortestCycle < 24 ? `ada siklus pendek (${shortestCycle} hari; <24)` : longestCycle > 38 ? `ada siklus panjang (${longestCycle} hari; >38)` : 'semua jarak tercatat dalam rentang umum (24–38 hari)';
  const overallStatus = cycleLengths.length < 1 ? 'Butuh minimal 2 tanggal mulai' : cycleOkay && variationOkay && !periodLengths.length ? 'Durasi belum dikonfirmasi' : cycleOkay && durationOkay && variationOkay ? 'Dalam rentang umum' : longGaps > 0 || !cycleOkay ? 'Di luar rentang umum' : 'Perlu dipantau';

  const dates = useMemo(() => {
    const first = new Date(month.getFullYear(), month.getMonth(), 1); const mondayOffset = (first.getDay() + 6) % 7; first.setDate(first.getDate() - mondayOffset);
    return Array.from({ length: 42 }, (_, index) => { const day = new Date(first); day.setDate(first.getDate() + index); return isoDate(day); });
  }, [month]);

  const isPredictedPeriod = (date: string) => calendarPredictions.some((item) => date >= item.start && date <= item.end);
  const isFertileDay = (date: string) => calendarPredictions.some((item) => item.fertileStart && date >= item.fertileStart && date <= item.fertileEnd);
  const isOvulationDay = (date: string) => calendarPredictions.some((item) => item.ovulation === date);
  const dailyByDate = useMemo(() => new Map(dailyLogs.map((item) => [item.date, item])), [dailyLogs]);
  const currentDaily = dailyByDate.get(dailyDate);
  const currentPadChanges = currentDaily?.padChanges ?? EMPTY_PAD_CHANGES;
  const allPadChanges = useMemo(() => dailyLogs.flatMap((log) => log.padChanges ?? []), [dailyLogs]);
  const latestPadChange = allPadChanges.reduce<PadChange | undefined>((latest, change) =>
    Date.parse(change.time) <= Date.now() && (!latest || change.time > latest.time) ? change : latest, undefined);
  const rapidFullPads = useMemo(() => hasRapidFullPads(allPadChanges, currentPadChanges), [allPadChanges, currentPadChanges]);
  let consecutiveDays = dailyFlow === 'Tidak ada' || !dailyDate ? 0 : 1;
  if (consecutiveDays) {
    for (const direction of [-1, 1]) {
      for (let date = addDays(dailyDate, direction); consecutiveDays <= 7; date = addDays(date, direction)) {
        const nearbyFlow = flowOn(date);
        if (!nearbyFlow || nearbyFlow === 'Tidak ada') break;
        consecutiveDays += 1;
      }
    }
  }
  const prolonged = consecutiveDays > 7;
  const careSummary = { flow: dailyFlow, pain: dailyPain ?? null, symptoms: MENSTRUAL_SYMPTOMS.filter((item) => dailySymptoms.includes(item)) };

  useEffect(() => {
    const update = () => setToday(todayISO());
    const timer = window.setInterval(update, 15_000);
    document.addEventListener('visibilitychange', update);
    return () => { window.clearInterval(timer); document.removeEventListener('visibilitychange', update); };
  }, []);
  useEffect(() => { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(sorted)); } catch { setError('Browser tidak dapat menyimpan data lokal. Ekspor file .ics sebagai cadangan.'); } }, [sorted]);
  useEffect(() => { try { localStorage.setItem(DAILY_STORAGE_KEY, JSON.stringify(validateMenstrualDailyLogs(dailyLogs))); } catch { setError('Catatan harian tidak dapat disimpan. Ekspor file .ics sebagai cadangan.'); } }, [dailyLogs]);

  const selectDailyDate = (date: string) => {
    if (date === dailyDate) return;
    setDailyDate(date);
    setDailyDraft(dailyByDate.get(date) ?? EMPTY_DAILY);
  };
  const updateDailyLog = (next: MenstrualDailyLog) => {
    setError(''); setMessage('');
    const updated = [...dailyLogs.filter((log) => log.date !== next.date), next].sort((a, b) => a.date.localeCompare(b.date));
    try { validateMenstrualDailyLogs(updated); }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Catatan harian tidak valid.'); return false; }
    setDailyLogs(updated);
    return true;
  };
  const saveDailyLog = (event: React.FormEvent) => {
    event.preventDefault();
    if (!updateDailyLog({ ...dailyDraft, date: dailyDate, note: dailyNote.trim(), pain: dailyPain, padChanges: currentDaily?.padChanges })) return;
    setMessage(`Catatan harian ${dateLabel(dailyDate)} disimpan di perangkat ini.`);
  };
  const addPadChange = (change: PadChange) => {
    if (Date.parse(change.time) > Date.now()) return 'Jam ganti pembalut tidak boleh di masa depan.';
    if (currentPadChanges.some((item) => item.time === change.time)) return 'Pergantian pada jam itu sudah tercatat.';
    if (!updateDailyLog({ ...(currentDaily ?? EMPTY_DAILY), date: dailyDate, padChanges: [...currentPadChanges, change] })) return 'Catatan ganti belum bisa ditambahkan. Periksa pesan di bagian atas halaman.';
  };
  const removePadChange = (time: string) => {
    if (!currentDaily) return;
    updateDailyLog({ ...currentDaily, padChanges: currentPadChanges.filter((item) => item.time !== time) });
  };
  const deleteDailyLog = () => {
    if (currentPadChanges.length && !window.confirm('Hapus catatan harian beserta riwayat ganti pembalut pada tanggal ini?')) return;
    setDailyLogs((current) => current.filter((log) => log.date !== dailyDate));
    setDailyDraft(EMPTY_DAILY);
    setError('');
    setMessage(`Catatan harian ${dateLabel(dailyDate)} dihapus.`);
  };

  const resetForm = (clearFeedback = true) => { setStartDate(todayISO()); setEndDate(todayISO()); setFlow('Sedang'); setSymptoms([]); setNote(''); setEditingId(''); if (clearFeedback) { setError(''); setMessage(''); } };
  const saveEntry = (event: React.FormEvent) => {
    event.preventDefault(); setError(''); setMessage('');
    if (!startDate || !endDate || endDate < startDate) { setError('Tanggal selesai harus sama atau setelah tanggal mulai.'); return; }
    const existing = entries.find((item) => item.id === editingId);
    const next: CycleEntry = { id: existing?.id ?? createId(), startDate, endDate, flow, symptoms, note: note.trim(), calendarUid: existing?.calendarUid };
    setEntries((current) => [...current.filter((item) => item.id !== next.id), next].sort((a, b) => a.startDate.localeCompare(b.startDate)));
    const successMessage = editingId ? 'Catatan siklus diperbarui.' : 'Catatan siklus disimpan di perangkat ini.'; resetForm(false); setMessage(successMessage);
  };
  const editEntry = (entry: CycleEntry) => { setSection('Kalender'); setEditingId(entry.id); setStartDate(entry.startDate); setEndDate(entry.endDate); setFlow(entry.flow); setSymptoms(entry.symptoms); setNote(entry.note); setError(''); requestAnimationFrame(() => formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })); };
  const deleteEntry = (entry: CycleEntry) => { if (!window.confirm(`Hapus catatan mulai ${dateLabel(entry.startDate)}?`)) return; setEntries((current) => current.filter((item) => item.id !== entry.id)); if (editingId === entry.id) resetForm(); setMessage('Catatan dihapus dari perangkat ini.'); };
  const clickCalendarDate = (date: string) => {
    selectDailyDate(date);
    setSection('Harian');
    requestAnimationFrame(() => document.getElementById('daily-log-form')?.scrollIntoView({ block: 'start' }));
  };

  const exportIcs = () => {
    const content = buildCalendar(sorted, dailyLogs, includeHistory, includePrediction, prediction);
    downloadFile(new Blob([content], { type: 'text/calendar;charset=utf-8' }), 'pelacak-siklus-menstruasi.ics');
    setMessage('File .ics berhasil dibuat dan diunduh.');
  };
  const importIcs = async (file?: File) => {
    if (!file) return; setError(''); setMessage('');
    try {
      const text = await file.text(); if (!text.includes('BEGIN:VCALENDAR')) throw new Error('File ini bukan kalender iCalendar (.ics) yang valid.');
      const events = parseCalendar(text); const candidates = events.filter((event) => /haid|menstruasi|menstrual|menses|period/i.test(event.summary) && !/prediksi|perkiraan|prediction|ovulasi|masa subur/i.test(event.summary));
      if (!candidates.length) { setMessage('Tidak ditemukan event haid tercatat. Event prediksi dan masa subur tidak diimpor sebagai riwayat.'); return; }
      let added = 0; let addedDaily = 0; let duplicates = 0; let dailyDuplicates = 0;
      const knownDates = new Set(entries.map((item) => `${item.startDate}/${addDays(item.endDate, 1)}`)); const knownUids = new Set(entries.map((item) => item.calendarUid).filter(Boolean)); const next = [...entries];
      const knownDailyDates = new Set(dailyLogs.map((item) => item.date)); const nextDaily = [...dailyLogs];
      for (const event of candidates) {
        const description = event.description;
        if (/Catatan haid harian/i.test(event.summary)) {
          if (knownDailyDates.has(event.start)) { dailyDuplicates += 1; continue; }
          const noteIndex = description.search(/^Catatan: /im);
          const fields = noteIndex < 0 ? description : description.slice(0, noteIndex);
          const dailyFlowMatch = fields.match(/^Intensitas aliran: (Tidak ada|Bercak|Ringan|Sedang|Deras)$/im);
          const dailySymptomMatch = fields.match(/^Gejala: (.+)$/im);
          const painMatch = fields.match(/^Skala nyeri: (.+)$/m);
          const padMatch = fields.match(/^Ganti pembalut: (.+)$/m);
          const dailyLog: MenstrualDailyLog = {
            ...Object.fromEntries(wellbeingKeys.map(key => {
              const prefix = WELLBEING[key].label + ': ';
              return [key, fields.split('\n').find(line => line.startsWith(prefix))?.slice(prefix.length)];
            })),
            date: event.start,
            flowRecorded: Boolean(dailyFlowMatch),
            flow: MENSTRUAL_DAILY_FLOW.find((value) => value.toLowerCase() === dailyFlowMatch?.[1].toLowerCase()) ?? 'Tidak ada',
            symptoms: dailySymptomMatch?.[1] && dailySymptomMatch[1] !== 'Tidak dicatat' ? dailySymptomMatch[1].split(/,\s*/) : [],
            note: noteIndex < 0 ? '' : description.slice(noteIndex + 'Catatan: '.length),
            pain: painMatch ? Number(painMatch[1]) : undefined,
            padChanges: padMatch ? JSON.parse(padMatch[1]) : undefined,
          };
          validateMenstrualDailyLogs([...nextDaily, dailyLog]);
          nextDaily.push(dailyLog);
          knownDailyDates.add(event.start); addedDaily += 1; continue;
        }
        if (knownDates.has(`${event.start}/${event.end}`) || (event.uid && knownUids.has(event.uid))) { duplicates += 1; continue; }
        const endDate = addDays(event.end, -1); const flowMatch = description.match(/Intensitas aliran:\s*(Ringan|Sedang|Deras)/i); const symptomMatch = description.match(/Gejala:\s*([^\n]+)/i); const noteMatch = description.match(/Catatan:\s*([^\n]+)/i);
        const parsedSymptoms = symptomMatch?.[1] && symptomMatch[1] !== 'Tidak dicatat' ? symptomMatch[1].split(/,\s*/) : [];
        next.push({ id: createId(), startDate: event.start, endDate: endDate >= event.start ? endDate : event.start, flow: (flowMatch?.[1] as Flow) || 'Sedang', symptoms: parsedSymptoms, note: noteMatch?.[1] || '', calendarUid: event.uid || undefined });
        knownDates.add(`${event.start}/${event.end}`); if (event.uid) knownUids.add(event.uid); added += 1;
      }
      setEntries(next.sort((a, b) => a.startDate.localeCompare(b.startDate)));
      setDailyLogs(nextDaily.sort((a, b) => a.date.localeCompare(b.date)));
      if (!dailyByDate.has(dailyDate)) {
        const importedDay = nextDaily.find((log) => log.date === dailyDate);
        if (importedDay) setDailyDraft(importedDay);
      }
      setMessage(`${added} siklus dan ${addedDaily} catatan harian ditambahkan${duplicates || dailyDuplicates ? ` · ${duplicates + dailyDuplicates} duplikat dilewati` : ''}.`);
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Tidak bisa membaca file kalender.'); }
    finally { if (importRef.current) importRef.current.value = ''; }
  };

  const cycleBarData = periods.slice(1).map((entry, index) => ({ start: periods[index].startDate, length: cycleLengths[index], period: periods[index].finished ? periodDays(periods[index]) : 0 }));
  const maxBar = Math.max(45, ...cycleBarData.map((item) => item.length));
  const monthName = new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric' }).format(month);
  const setMonthBy = (change: number) => setMonth((value) => new Date(value.getFullYear(), value.getMonth() + change, 1));

  return <section className="menstrual-tracker mx-auto max-w-6xl space-y-5">
    <header className="rounded-3xl bg-gradient-to-br from-rose-950 via-rose-900 to-violet-950 p-5 text-white shadow-sm sm:p-7"><div className="flex items-center gap-3"><CalendarDays size={23}/><div><h1 className="text-xl font-bold sm:text-2xl">Pelacak Siklus Menstruasi</h1><p className="mt-1 text-sm text-rose-100">Catat siklus, kenali gejala, dan pantau kapan terakhir ganti pembalut.</p></div></div></header>
    <nav aria-label="Menu siklus" className="grid grid-cols-5 gap-1 rounded-2xl bg-slate-100 p-1">
      {sections.map(item => <button type="button" key={item} aria-current={section === item ? 'page' : undefined}
        onClick={() => { setSection(item); setMessage(''); }}
        className={`rounded-xl py-3 text-[11px] font-semibold sm:text-sm ${section === item ? 'bg-rose-700 text-white shadow-sm' : 'text-slate-600 hover:bg-white'}`}>{item}</button>)}
    </nav>
    <div className="rounded-xl border border-blue-200 bg-blue-50 p-3 text-xs leading-5 text-blue-900"><Activity size={15} className="mr-1 inline"/>Catatan disimpan di browser dan bisa dicadangkan lewat file .ics. Gemini menerima ringkasan pilihanmu saat kamu menyetujui dan meminta pesan AI.</div>
    {error && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{error}</div>}{message && <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{message}</div>}


    <div hidden={section !== 'Harian'}>
      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
        <StatCard title="Siklus hari ini" value={latestStart ? `Hari ke-${dayDiff(latestStart, today) + 1}` : 'Belum tercatat'} note={latestStart ? 'Mulai ' + dateLabel(latestStart) : 'Catat hari pertama haid'}/>
        <StatCard title="Perkiraan haid" value={untilNext === null ? 'Belum cukup data' : untilNext === 0 ? 'Hari ini' : untilNext > 0 ? `${untilNext} hari lagi` : `${-untilNext} hari lewat`} note={prediction ? dateLabel(prediction.nextStart) : 'Butuh dua awal haid'} tone="amber"/>
        <div className="col-span-2 sm:col-span-1"><StatCard title="Aliran hari ini" value={flowOn(today) ?? 'Belum dicatat'} note={dateLabel(today)} tone="green"/></div>
      </div>
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(300px,1fr)]">
        <form id="daily-log-form" onSubmit={saveDailyLog} className="scroll-mt-4 space-y-4 rounded-2xl border border-rose-100 bg-gradient-to-br from-white to-rose-50/60 p-4 shadow-sm sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2"><div><h2 className="font-semibold">Catatan harian</h2><p className="text-xs text-slate-500">Cek kondisi dan pantau pembalut untuk tanggal yang kamu pilih.</p></div><button type="button" onClick={() => selectDailyDate(today)} className="rounded-lg border border-rose-200 bg-white px-3 py-2 text-xs font-medium text-rose-800 hover:bg-rose-50">Hari ini</button></div>
          <label className="block text-sm font-medium text-slate-700">Tanggal<input required type="date" value={dailyDate} onChange={(event) => selectDailyDate(event.target.value)} className="mt-1.5 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900"/></label>
          <PadTracker key={dailyDate} date={dailyDate} today={dailyDate === today} changes={currentPadChanges} latest={latestPadChange} onAdd={addPadChange} onRemove={removePadChange}/>
          <label className="block text-sm font-medium text-slate-700">Aliran perdarahan<select value={dailyDraft.flowRecorded === false ? '' : dailyFlow} onChange={(event) => setDailyDraft((old) => ({ ...old, flowRecorded: !!event.target.value, flow: (event.target.value || 'Tidak ada') as MenstrualDailyFlow }))} className="mt-1.5 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm"><option value="">Belum dicatat · ikuti rentang jika ada</option>{MENSTRUAL_DAILY_FLOW.map((item) => <option key={item}>{item}</option>)}</select></label>
          <p className="text-xs leading-5 text-slate-600">Aliran harian menggantikan intensitas rentang. Pada hari pertama tanpa darah, pilih <strong>Tidak ada</strong> dan simpan untuk mengakhiri haid sehari sebelumnya.</p>
          {dailyDate && <p className="text-sm font-medium text-rose-900">Aliran tersimpan · {flowOn(dailyDate) ?? 'Belum dicatat'}</p>}
          <label className="block text-sm font-medium text-slate-700">Skala nyeri
            <select aria-label="Skala nyeri" value={dailyPain ?? ''} onChange={(event) => setDailyDraft((old) => ({ ...old, pain: event.target.value === '' ? undefined : Number(event.target.value) }))} className="mt-1.5 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm">
              <option value="">Belum dicatat</option>
              {Array.from({ length: 11 }, (_, score) => <option key={score} value={score}>{score}{score === 0 ? ' · Tidak nyeri' : score === 10 ? ' · Nyeri terberat' : ''}</option>)}
            </select>
          </label>
          <fieldset><legend className="text-sm font-medium text-slate-700">Gejala pada tanggal ini</legend><div className="mt-2 flex flex-wrap gap-2">{MENSTRUAL_SYMPTOMS.map((symptom) => <label key={symptom} className={`cursor-pointer rounded-full border px-2.5 py-1.5 text-xs ${dailySymptoms.includes(symptom) ? 'border-rose-400 bg-rose-50 text-rose-900' : 'border-slate-200 bg-white text-slate-600'}`}><input type="checkbox" className="sr-only" checked={dailySymptoms.includes(symptom)} onChange={(event) => setDailyDraft((old) => ({ ...old, symptoms: event.target.checked ? [...old.symptoms, symptom] : old.symptoms.filter((item) => item !== symptom) }))}/>{symptom}</label>)}</div></fieldset>
          <div className="grid gap-3 sm:grid-cols-3">
            {wellbeingKeys.map(key => <label key={key} className="text-sm font-medium text-slate-700">{WELLBEING[key].label}
              <select className="mt-1.5 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm"
                value={dailyDraft[key] ?? ''} onChange={event => setDailyDraft(old => ({ ...old, [key]: event.target.value || undefined }))}>
                <option value="">Belum dicatat</option>
                {WELLBEING[key].options.map(item => <option key={item}>{item}</option>)}
              </select>
            </label>)}
          </div>
          <label className="block text-sm font-medium text-slate-700">Catatan tanggal ini<textarea value={dailyNote} onChange={(event) => setDailyDraft((old) => ({ ...old, note: event.target.value }))} rows={2} maxLength={1000} placeholder="Opsional" className="mt-1.5 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900"/></label>
          <div className="flex flex-wrap gap-2"><button type="submit" className="inline-flex items-center gap-2 rounded-lg bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-rose-700"><Plus size={16}/>{dailyByDate.has(dailyDate) ? 'Simpan perubahan harian' : 'Simpan catatan harian'}</button>{dailyByDate.has(dailyDate) && <button type="button" onClick={deleteDailyLog} className="inline-flex items-center gap-2 rounded-lg border border-rose-200 px-3 py-2.5 text-sm font-medium text-rose-700 hover:bg-rose-50"><Trash2 size={15}/>Hapus catatan tanggal ini</button>}</div>
          <div className="border-t border-rose-100 pt-3"><p className="text-xs font-medium text-slate-700">Catatan terbaru ({dailyLogs.length})</p>{dailyLogs.length ? <div className="mt-2 flex flex-wrap gap-2">{[...dailyLogs].reverse().slice(0, 7).map((log) => <button key={log.date} type="button" onClick={() => selectDailyDate(log.date)} className={`rounded-full border px-3 py-1.5 text-xs ${log.date === dailyDate ? 'border-rose-400 bg-rose-50 text-rose-900' : 'border-slate-200 bg-white text-slate-700'}`}>{dateLabel(log.date)} · {log.flowRecorded === false ? 'Belum dicatat' : log.flow}{log.padChanges?.length ? ` · ${log.padChanges.length} ganti` : ''}</button>)}</div> : <p className="mt-1 text-xs text-slate-500">Belum ada catatan harian.</p>}</div>
        </form>

        <MenstrualCare summary={careSummary} rapidFullPads={rapidFullPads} prolonged={prolonged} dayKey={dailyDate}/>

      </div>
    </div>
    <div hidden={section !== 'Kalender'}>
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-semibold">Kalender siklus</h2><p className="text-xs text-slate-500">Ketuk tanggal untuk mencatat kondisi hari itu.</p></div><div className="flex items-center gap-2"><button type="button" aria-label="Bulan sebelumnya" onClick={() => setMonthBy(-1)} className="rounded-lg border border-slate-200 p-2 hover:bg-slate-50"><ArrowLeft size={15}/></button><span className="min-w-32 text-center text-sm font-semibold capitalize">{monthName}</span><button type="button" aria-label="Bulan berikutnya" onClick={() => setMonthBy(1)} className="rounded-lg border border-slate-200 p-2 hover:bg-slate-50"><ArrowRight size={15}/></button></div></div>
          <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-medium text-slate-500">{['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'].map((weekday) => <span key={weekday} className="py-1">{weekday}</span>)}</div><div className="grid grid-cols-7 gap-1">{dates.map((date) => { const day = Number(date.slice(-2)); const sameMonth = date.slice(0, 7) === `${month.getFullYear()}-${String(month.getMonth() + 1).padStart(2, '0')}`; const daily = dailyByDate.get(date); const intensity = flowOn(date); const actual = intensity && intensity !== 'Tidak ada'; const predicted = !intensity && isPredictedPeriod(date); const fertileDay = !actual && !predicted && isFertileDay(date); const ovulation = isOvulationDay(date); return <button key={date} type="button" onClick={() => clickCalendarDate(date)} aria-pressed={dailyDate === date} aria-label={`${dateLabel(date)}${intensity ? `, aliran: ${intensity.toLowerCase()}` : predicted ? ', prediksi haid' : fertileDay ? ', perkiraan masa subur' : ''}`} title={intensity ? `Aliran: ${intensity}` : predicted ? 'Prediksi haid' : fertileDay ? 'Perkiraan masa subur' : 'Klik untuk catatan harian'} className={`relative flex aspect-square items-center justify-center rounded-lg text-xs transition focus-visible:outline-2 focus-visible:outline-blue-500 ${!sameMonth ? 'text-slate-300' : 'text-slate-700'} ${actual ? flowColor[intensity] : predicted ? 'border-2 border-dashed border-rose-400 bg-rose-50 text-rose-800' : fertileDay ? 'bg-teal-100 text-teal-900' : 'hover:bg-slate-100'} ${dailyDate === date ? 'ring-2 ring-blue-500 ring-offset-1' : date === today ? 'ring-2 ring-blue-500 ring-offset-1' : ''}`}><span>{day}</span>{daily && <span aria-hidden="true" className={`absolute bottom-1 h-1.5 w-1.5 rounded-full ${daily.flow === 'Tidak ada' ? 'bg-slate-500' : daily.flow === 'Deras' ? 'bg-white' : 'bg-rose-800'}`}/>}{ovulation && <span aria-hidden="true" className="absolute bottom-1 h-1.5 w-1.5 rounded-full bg-blue-700"/>}</button>; })}</div>
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-slate-500"><span><i className="mr-1 inline-block h-2.5 w-2.5 rounded bg-rose-500"/>Aliran tercatat · makin gelap makin deras</span><span>● Catatan harian</span><span><i className="mr-1 inline-block h-2.5 w-2.5 rounded border border-dashed border-rose-400"/>Prediksi haid</span><span><i className="mr-1 inline-block h-2.5 w-2.5 rounded bg-teal-200"/>Masa subur</span><span>● Ovulasi perkiraan</span></div>
        </section>

        <form ref={formRef} onSubmit={saveEntry} className="scroll-mt-4 space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2"><div><h2 className="font-semibold">{editingId ? 'Edit rentang siklus' : 'Catat rentang haid'}</h2><p className="text-xs text-slate-500">Untuk aliran dan gejala yang berubah tiap hari, gunakan Catatan harian.</p></div><button type="button" onClick={() => resetForm()} className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50">Reset formulir</button></div>
          <div className="grid gap-3 sm:grid-cols-2"><label className="block text-sm font-medium text-slate-700">Tanggal mulai haid (HPHT)<input required type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} className="mt-1.5 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-100"/></label><label className="block text-sm font-medium text-slate-700">Hari terakhir haid (masih ada darah)<input required type="date" min={startDate} value={endDate} onChange={(event) => setEndDate(event.target.value)} className="mt-1.5 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-100"/><span className="mt-1 block text-[11px] text-slate-500">Durasi: {dayDiff(startDate, endDate) >= 0 ? dayDiff(startDate, endDate) + 1 : 0} hari</span></label></div>
          <div className="grid gap-3 sm:grid-cols-2"><label className="block text-sm font-medium text-slate-700">Intensitas aliran<select value={flow} onChange={(event) => setFlow(event.target.value as Flow)} className="mt-1.5 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm"><option>Ringan</option><option>Sedang</option><option>Deras</option></select></label><fieldset><legend className="text-sm font-medium text-slate-700">Gejala</legend><div className="mt-2 flex flex-wrap gap-2">{SYMPTOMS.map((symptom) => <label key={symptom} className={`cursor-pointer rounded-full border px-2.5 py-1.5 text-xs ${symptoms.includes(symptom) ? 'border-blue-500 bg-blue-50 text-blue-800' : 'border-slate-200 text-slate-600'}`}><input type="checkbox" className="sr-only" checked={symptoms.includes(symptom)} onChange={(event) => setSymptoms((old) => event.target.checked ? [...old, symptom] : old.filter((item) => item !== symptom))}/>{symptom}</label>)}</div></fieldset></div>
          <label className="block text-sm font-medium text-slate-700">Catatan bebas<textarea value={note} onChange={(event) => setNote(event.target.value)} rows={2} maxLength={800} placeholder="Catatan pribadi (opsional)" className="mt-1.5 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-100"/></label>
          <button type="submit" className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"><Plus size={16}/>{editingId ? 'Simpan perubahan' : 'Simpan siklus'}</button>
        </form>

      </div>
    </div>
    <div hidden={section !== 'Riwayat'}>
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <h2 className="font-semibold">Riwayat siklus</h2>
          <p className="text-xs leading-5 text-slate-600">Hari berurutan dari rentang dan catatan harian dihitung sekali. Bercak saja tidak memulai siklus. Jika ada hari yang lupa dicatat, lengkapi rentangnya agar siklus tidak terpisah.</p>
          <div className="max-h-64 space-y-2 overflow-auto">
            {[...periods].reverse().map(period => <div key={period.startDate} className="rounded-xl bg-rose-50 p-3 text-xs">
              <p className="font-semibold">{dateLabel(period.startDate)} – {dateLabel(period.endDate)}</p>
              <p className="mt-1">{periodDays(period)} hari tercatat · {period.finished ? 'Selesai' : 'Akhir belum dikonfirmasi'}</p>
              {!period.finished && <button type="button" className="mt-2 font-semibold text-rose-800 underline" onClick={() => clickCalendarDate(addDays(period.endDate, 1))}>Catat kondisi hari berikutnya</button>}
            </div>)}
            {!periods.length && <p className="text-xs text-slate-500">Belum ada haid tercatat.</p>}
          </div>
        </section>
        <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <button type="button" onClick={() => setSection('Kalender')} className="rounded-lg bg-rose-700 px-3 py-2 text-sm font-semibold text-white">Catat rentang haid</button>
          <div className="flex flex-wrap items-center justify-between gap-2"><div><h2 className="font-semibold">Rentang yang kamu isi</h2><p className="text-xs text-slate-500">{sorted.length} catatan tersimpan di browser ini</p></div>{sorted.length > 0 && <button type="button" onClick={() => { if (window.confirm('Hapus semua rentang? Catatan harian tetap tersimpan.')) { setEntries([]); resetForm(); setMessage('Semua rentang dihapus. Catatan harian tetap tersimpan.'); } }} className="text-xs font-medium text-rose-600 hover:underline">Hapus semua rentang</button>}</div>
          {sorted.length ? <div className="space-y-2">{[...sorted].reverse().map((entry) => { return <article key={entry.id} className="flex flex-wrap items-start justify-between gap-3 rounded-xl bg-slate-50 p-3"><div className="min-w-0"><h3 className="text-sm font-semibold text-slate-800">{dateLabel(entry.startDate)}{entry.startDate !== entry.endDate && ` – ${dateLabel(entry.endDate)}`}</h3><p className="mt-1 text-xs text-slate-500">{periodDays(entry)} hari · Aliran {entry.flow}{entry.symptoms.length ? ` · ${entry.symptoms.join(', ')}` : ''}</p>{entry.note && <p className="mt-1 whitespace-pre-wrap text-xs text-slate-600">{entry.note}</p>}</div><div className="flex gap-1"><button type="button" aria-label="Edit catatan" onClick={() => editEntry(entry)} className="rounded-lg p-2 text-slate-600 hover:bg-white"><Pencil size={15}/></button><button type="button" aria-label="Hapus catatan" onClick={() => deleteEntry(entry)} className="rounded-lg p-2 text-rose-600 hover:bg-white"><Trash2 size={15}/></button></div></article>; })}</div> : <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-500">Belum ada rentang manual.</p>}
        </section>
      </div>
    </div>
    {(section === 'Analisis' || section === 'Laporan') && <div className="flex flex-wrap items-center justify-between gap-2">
      <label className="text-sm font-medium">Rentang {section === 'Analisis' ? 'tren harian' : 'laporan PDF'}
        <select className="ml-2 rounded-lg border border-slate-200 bg-white p-2" value={windowDays} onChange={e => setWindowDays(Number(e.target.value))}>
          {[30, 90, 180, 365].map(days => <option key={days} value={days}>{days} hari</option>)}
        </select>
      </label>
      <span className="text-xs text-slate-500">{dateLabel(reportStart)} – {dateLabel(today)}</span>
    </div>}
    <div hidden={section !== 'Analisis'}>
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <div className="space-y-4">
          <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4">
            <h2 className="font-semibold">Tren harian</h2>
            <div className="grid grid-cols-2 gap-2">
              <StatCard title="Hari dicatat" value={`${insights.days.length} dari ${windowDays}`} note={`${insights.changes} kali ganti pembalut`}/>
              <StatCard title="Rata-rata nyeri" value={insights.meanPain === null ? '—' : `${insights.meanPain.toFixed(1)}/10`} note={insights.painDays ? `${insights.painDays} hari · tertinggi ${insights.maxPain}/10` : 'Belum ada skor'}/>
            </div>
            {[{ label: 'Gejala', counts: insights.symptoms }, ...insights.wellbeing].map(group =>
              <div key={group.label} className="space-y-2">
                <h3 className="text-sm font-semibold">{group.label}</h3>
                {!group.counts.length && <p className="text-xs text-slate-500">Belum dicatat dalam rentang ini.</p>}
                {group.counts.map(([label, count]) => <div key={label} className="text-xs">
                  <div className="flex justify-between gap-2"><span className="break-all">{label}</span><span className="shrink-0">{count} hari</span></div>
                  <div className="mt-1 h-1.5 rounded-full bg-slate-100"><div className="h-full rounded-full bg-rose-500" style={{ width: `${100 * count / insights.days.length}%` }}/></div>
                </div>)}
              </div>)}
            <p className="text-xs text-slate-500">Panjang batang menunjukkan proporsi dari hari yang dicatat. Skor nyeri kosong tidak dihitung sebagai nol.</p>
          </section>
        <section className="space-y-2 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"><h2 className="font-semibold">Tren siklus</h2>{cycleBarData.length ? <><svg viewBox="0 0 640 220" role="img" aria-label="Grafik panjang siklus dan durasi haid" className="w-full"><line x1="42" x2="620" y1="174" y2="174" stroke="#94a3b8"/><line x1="42" x2="620" y1={174 - 24 / maxBar * 140} y2={174 - 24 / maxBar * 140} stroke="#86efac" strokeDasharray="4 4"/><line x1="42" x2="620" y1={174 - 38 / maxBar * 140} y2={174 - 38 / maxBar * 140} stroke="#86efac" strokeDasharray="4 4"/>{cycleBarData.map((item, index) => { const x = 54 + index * Math.min(70, 550 / cycleBarData.length); const cycleHeight = item.length / maxBar * 140; const periodHeight = item.period / maxBar * 140; return <g key={item.start}><rect x={x} y={174 - cycleHeight} width="22" height={cycleHeight} rx="4" fill="#3b82f6"/><rect x={x + 25} y={174 - periodHeight} width="15" height={periodHeight} rx="3" fill="#fb7185"/><text x={x + 15} y="190" textAnchor="middle" fontSize="9" fill="#64748b">{item.start.slice(5)}</text><text x={x + 10} y={174 - cycleHeight - 5} textAnchor="middle" fontSize="9" fill="#1e3a8a">{item.length}</text></g>; })}<text x="10" y="35" fontSize="9" fill="#64748b">Hari</text></svg><div className="flex gap-4 text-[11px] text-slate-500"><span><i className="mr-1 inline-block h-2.5 w-2.5 rounded bg-blue-500"/>Panjang siklus</span><span><i className="mr-1 inline-block h-2.5 w-2.5 rounded bg-rose-400"/>Durasi haid</span></div></> : <p className="rounded-lg bg-slate-50 p-3 text-xs leading-5 text-slate-500">Grafik akan tampil setelah tercatat setidaknya dua siklus.</p>}</section>
        </div>
        <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"><div><h2 className="font-semibold">Analisis pola pribadi</h2><p className="text-xs text-slate-500">Menggunakan seluruh riwayat. Siklus dihitung dari awal haid ke awal berikutnya. Rata-rata durasi hanya memakai haid yang sudah selesai.</p></div><div className="grid grid-cols-2 gap-2"><StatCard title="Rata-rata siklus" value={cycleLengths.length ? `${averageCycle.toFixed(1)} hari` : '—'} note={cycleLengths.length ? `${cycleLengths.length} jarak antarhaid` : 'Butuh 2 tanggal mulai'} tone={cycleOkay ? 'green' : 'amber'}/><StatCard title="Terpendek / terpanjang" value={cycleLengths.length ? `${shortestCycle} / ${longestCycle} hari` : '—'}/><StatCard title="Variasi siklus" value={cycleLengths.length ? `${variation} hari` : '—'} note="Selisih terpanjang dan terpendek" tone={variationOkay ? 'green' : 'amber'}/><StatCard title="Rata-rata durasi haid" value={periodLengths.length ? `${averagePeriod.toFixed(1)} hari` : '—'} tone={durationOkay ? 'green' : 'amber'}/></div><div className={`rounded-xl border p-3 ${overallStatus === 'Dalam rentang umum' ? 'border-emerald-200 bg-emerald-50' : overallStatus === 'Butuh minimal 2 tanggal mulai' ? 'border-blue-200 bg-blue-50' : 'border-amber-200 bg-amber-50'}`}><p className="text-xs font-semibold">Status panduan umum</p><p className="mt-1 text-sm font-bold">{overallStatus}</p><ul className="mt-2 space-y-1 text-xs text-slate-600"><li>Panjang siklus: {cycleStatus}</li><li>Variasi: {cycleLengths.length ? variationOkay ? 'hingga 9 hari' : 'lebih dari 9 hari' : 'belum cukup data'}</li><li>Durasi haid: {periodLengths.length ? durationOkay ? 'semua haid selesai dalam rentang 2–8 hari' : 'ada durasi di luar rentang 2–8 hari' : 'belum cukup data'}</li></ul>{longGaps > 0 && <p className="mt-2 rounded-lg bg-amber-100 p-2 text-xs leading-5 text-amber-900">Ada {longGaps} jeda 90 hari atau lebih. Siklus tetap tercatat, tetapi sebaiknya dibicarakan dengan tenaga kesehatan, terutama jika haid berhenti selama 3 bulan.</p>}</div>
          {prediction ? <div className="grid grid-cols-1 gap-2"><StatCard title="Perkiraan haid berikutnya" value={dateLabel(prediction.nextStart)} note={`Rata-rata jarak yang tercatat: ${averageCycle.toFixed(1)} hari; tanggal bisa jauh berbeda jika pola bervariasi.`}/>{prediction.ovulation && fertile ? <><StatCard title="Ovulasi perkiraan" value={dateLabel(prediction.ovulation)} note="Perkiraan kalender sekitar 14 hari sebelum haid berikutnya."/><StatCard title="Jendela masa subur" value={`${dateLabel(fertile.start)} – ${dateLabel(fertile.end)}`} note="Perkiraan kalender; jangan digunakan sebagai kontrasepsi."/></> : <p className="rounded-lg bg-amber-50 p-3 text-xs leading-5 text-amber-900">Ovulasi dan masa subur tidak diperkirakan karena jarak siklus di luar rentang umum atau terlalu bervariasi untuk hitungan kalender yang bermakna.</p>}</div> : <p className="rounded-lg bg-slate-50 p-3 text-xs leading-5 text-slate-500">Perkiraan muncul setelah ada setidaknya dua tanggal mulai haid.</p>}
          <p className="text-[11px] leading-5 text-slate-500">Panduan FIGO umum untuk usia reproduktif: siklus 24–38 hari, perdarahan sampai 8 hari. Variasi keteraturan bergantung usia; batas 9 hari di sini adalah ringkasan umum karena usia tidak diminta. Pola ini bukan diagnosis.</p>
        </section>

      </div>
    </div>
    <div hidden={section !== 'Laporan'}>
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="font-semibold">Ringkasan untuk konsultasi</h2>
          <p className="text-sm text-slate-600">PDF berisi riwayat haid, intensitas, nyeri, gejala, suasana hati, energi, tidur dan jumlah ganti pembalut. Catatan bebas dan prediksi tidak disertakan.</p>
          <button type="button" disabled={makingReport || !reportAvailable} className="rounded-xl bg-rose-700 px-4 py-3 text-sm font-semibold text-white disabled:opacity-50" onClick={exportReport}>{makingReport ? 'Menyiapkan PDF…' : 'Unduh laporan PDF'}</button>
          {!reportAvailable && <p className="text-xs">Belum ada data dalam rentang ini.</p>}
          <p className="text-xs text-slate-500">PDF dan cadangan .ics berisi data pribadi. Pilih tempat penyimpanan dan penerima dengan hati-hati.</p>
        </section>
        <div className="space-y-4">
          <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5">
            <h2 className="font-semibold">Pengingat haid berikutnya</h2>
            {prediction && prediction.nextStart > today ? <>
              <label className="block text-sm">Ingatkan saya
                <select className="ml-2 rounded-lg border border-slate-200 bg-white p-2" value={lead} onChange={e => setLead(Number(e.target.value))}>
                  {[0, 1, 2, 3, 7].map(n => <option key={n} value={n}>{n ? n + ' hari sebelumnya' : 'Pada hari perkiraan'}</option>)}
                </select>
              </label>
              <p className="text-xs">{reminderDate > today ? dateLabel(reminderDate) + ' · 09.00 waktu lokal' : 'Pilih waktu pengingat setelah hari ini.'}</p>
              <button type="button" disabled={reminderDate <= today} onClick={() => downloadFile(new Blob([cycleReminder(reminderDate)], { type: 'text/calendar;charset=utf-8' }), 'pengingat.ics')} className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">Unduh pengingat .ics</button>
              <p className="text-xs text-slate-500">Impor ke kalender dan cek notifikasinya. Judul acara “Cek catatan pribadi”. Pengingat hanya sekali dan tidak mengikuti perubahan prediksi.</p>
            </> : <p className="text-sm text-slate-600">Tersedia setelah ada perkiraan haid yang akan datang.</p>}
          </section>
        <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"><div><h2 className="font-semibold">Kalender .ics</h2><p className="text-xs text-slate-500">Cadangkan input asli. Setelah diimpor, rentang dan catatan harian digabung kembali.</p></div><label className="flex items-start gap-2 text-xs text-slate-700"><input type="checkbox" checked={includeHistory} onChange={(event) => setIncludeHistory(event.target.checked)} className="mt-0.5"/>Sertakan rentang asli ({sorted.length}) dan catatan harian ({dailyLogs.length})</label><label className="flex items-start gap-2 text-xs text-slate-700"><input type="checkbox" checked={includePrediction} onChange={(event) => setIncludePrediction(event.target.checked)} className="mt-0.5"/>Sertakan prediksi berikutnya, ovulasi, dan masa subur</label><button type="button" onClick={exportIcs} disabled={!includeHistory && !includePrediction} className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-3 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"><Download size={16}/>Ekspor file .ics</button><input ref={importRef} type="file" accept=".ics,text/calendar" className="sr-only" onChange={(event) => void importIcs(event.target.files?.[0])}/><button type="button" onClick={() => importRef.current?.click()} className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-slate-300 px-3 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"><FileUp size={16}/>Impor & gabungkan .ics</button><div className="rounded-xl bg-slate-50 p-3 text-xs leading-5 text-slate-600"><p className="font-semibold text-slate-800">Impor ke Google Calendar</p><ol className="mt-1 list-inside list-decimal space-y-1"><li><b>Desktop:</b> buka Google Calendar → Setelan → Impor & ekspor → pilih file .ics dan kalender tujuan.</li><li><b>Mobile:</b> simpan file .ics lalu buka dengan aplikasi kalender yang mendukung impor; bila pilihan impor tidak tersedia, gunakan Google Calendar di browser desktop.</li></ol></div><p className="text-[11px] leading-5 text-slate-500">Import hanya menambahkan event yang dikenali sebagai haid. Event dengan tanggal mulai sama atau UID yang sama dilewati sebagai duplikat.</p></section>

        </div>
      </div>
    </div>
    <p className="text-center text-[11px] leading-5 text-slate-400">Pemantauan dan prediksi kalender bersifat edukatif, dapat meleset, dan bukan pengganti konsultasi atau diagnosis tenaga medis.</p>
  </section>;
}
