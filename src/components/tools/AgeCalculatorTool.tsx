import { useState } from 'react';
import { CalendarDays, Check, Copy, Download, RotateCcw, Sparkles } from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';
import { calculateAge, type AgeResult } from '../../utils/age-calculator.mjs';

function localDateValue(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function saveText(value: string) {
  const url = URL.createObjectURL(new Blob([value], { type: 'text/plain;charset=utf-8' }));
  const link = document.createElement('a'); link.href = url; link.download = 'hasil-kalkulator-usia.txt'; link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function AgeCalculatorTool() {
  const { language } = useLanguage();
  const english = language === 'en';
  const [birthDate, setBirthDate] = useState('');
  const [referenceDate, setReferenceDate] = useState(() => localDateValue(new Date()));
  const [result, setResult] = useState<AgeResult | null>(null);
  const [message, setMessage] = useState('');
  const [copied, setCopied] = useState(false);
  const text = english
    ? { title: 'Age Calculator', steps: '1. Enter a birth date or try the example. 2. Keep today’s date or choose a reference date. 3. Copy or download the result.', birth: 'Date of birth', reference: 'Calculate age on', calculate: 'Calculate age', example: 'Try with example', reset: 'Reset', empty: 'Enter a birth date to see the result.', age: 'Age', years: 'years', months: 'months', days: 'days', totalDays: 'Total days lived', nextBirthday: 'Next birthday', inDays: 'days to go', local: 'Dates are calculated locally in your browser and are not saved or sent.', fileNote: 'The downloaded text file is not encrypted.', copy: 'Copy result', copied: 'Copied', download: 'Download TXT', future: 'Date of birth cannot be after the reference date.', invalid: 'Check that both dates are valid.', copiedMessage: 'Result copied to clipboard.', copyError: 'Could not copy. Select the result and copy it manually.', downloadMessage: 'Text file downloaded.' }
    : { title: 'Kalkulator Usia', steps: '1. Masukkan tanggal lahir atau coba contoh. 2. Gunakan tanggal hari ini atau pilih tanggal acuan. 3. Salin atau unduh hasilnya.', birth: 'Tanggal lahir', reference: 'Hitung usia pada', calculate: 'Hitung usia', example: 'Coba dengan contoh', reset: 'Reset', empty: 'Masukkan tanggal lahir untuk melihat hasil.', age: 'Usia', years: 'tahun', months: 'bulan', days: 'hari', totalDays: 'Total hari hidup', nextBirthday: 'Ulang tahun berikutnya', inDays: 'hari lagi', local: 'Tanggal dihitung lokal di browser dan tidak disimpan atau dikirim.', fileNote: 'File teks hasil unduhan tidak dienkripsi.', copy: 'Salin hasil', copied: 'Tersalin', download: 'Unduh TXT', future: 'Tanggal lahir tidak boleh setelah tanggal acuan.', invalid: 'Periksa kembali tanggal yang dimasukkan.', copiedMessage: 'Hasil tersalin ke clipboard.', copyError: 'Tidak dapat menyalin. Pilih hasil lalu salin secara manual.', downloadMessage: 'File teks diunduh.' };
  const makeSummary = (age: AgeResult) => `${text.title}\n${text.birth}: ${birthDate}\n${text.reference}: ${referenceDate}\n${text.age}: ${age.years} ${text.years}, ${age.months} ${text.months}, ${age.days} ${text.days}\n${text.totalDays}: ${age.totalDays}\n${text.nextBirthday}: ${age.nextBirthday} (${age.daysUntilBirthday} ${text.inDays})`;
  const run = (birth = birthDate, reference = referenceDate) => {
    try { const age = calculateAge(birth, reference); setBirthDate(birth); setReferenceDate(reference); setResult(age); setMessage(''); setCopied(false); }
    catch (error) { setResult(null); setMessage(error instanceof Error && error.message.includes('tidak boleh setelah') ? text.future : text.invalid); }
  };
  const example = () => run('2000-01-01', localDateValue(new Date()));
  const reset = () => { setBirthDate(''); setReferenceDate(localDateValue(new Date())); setResult(null); setMessage(''); setCopied(false); };
  const copy = async () => { if (!result) return; try { await navigator.clipboard.writeText(makeSummary(result)); setCopied(true); setMessage(text.copiedMessage); } catch { setCopied(false); setMessage(text.copyError); } };
  const dateLabel = (value: string) => {
    const [year, month, day] = value.split('-').map(Number);
    return new Intl.DateTimeFormat(english ? 'en-US' : 'id-ID', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(year, month - 1, day)));
  };

  return <section className="mx-auto max-w-3xl space-y-5">
    <header className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7"><div className="flex items-center gap-3"><CalendarDays size={28} className="text-blue-700"/><div><h1 className="text-2xl font-bold text-slate-900">{text.title}</h1><p className="mt-1 text-sm text-slate-600">{text.steps}</p></div></div><p className="mt-4 rounded-xl bg-blue-50 p-3 text-xs leading-5 text-blue-900">{text.local}</p></header>
    <section className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:grid-cols-2 sm:p-6">
      <label className="text-sm font-medium text-slate-700">{text.birth}<input type="date" max={referenceDate} value={birthDate} onChange={(event) => setBirthDate(event.target.value)} className="mt-2 block w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"/></label>
      <label className="text-sm font-medium text-slate-700">{text.reference}<input type="date" value={referenceDate} onChange={(event) => setReferenceDate(event.target.value)} className="mt-2 block w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"/></label>
      <div className="flex flex-wrap gap-2 sm:col-span-2"><button type="button" onClick={() => run()} className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800"><Sparkles size={16}/>{text.calculate}</button><button type="button" onClick={example} className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700">{text.example}</button><button type="button" onClick={reset} className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700"><RotateCcw size={15}/>{text.reset}</button></div>
    </section>
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6" aria-live="polite">
      <h2 className="text-sm font-semibold text-slate-800">{text.title}</h2>
      {result ? <><p className="mt-3 rounded-xl bg-slate-50 p-4 text-xl font-bold text-slate-900">{result.years} {text.years}, {result.months} {text.months}, {result.days} {text.days}</p><dl className="mt-3 grid gap-3 sm:grid-cols-2"><div className="rounded-xl border border-slate-200 p-3"><dt className="text-xs text-slate-500">{text.totalDays}</dt><dd className="mt-1 text-lg font-semibold text-slate-900">{new Intl.NumberFormat(english ? 'en-US' : 'id-ID').format(result.totalDays)}</dd></div><div className="rounded-xl border border-slate-200 p-3"><dt className="text-xs text-slate-500">{text.nextBirthday}</dt><dd className="mt-1 text-lg font-semibold text-slate-900">{dateLabel(result.nextBirthday)}</dd><dd className="text-xs text-slate-500">{result.daysUntilBirthday} {text.inDays}</dd></div></dl><div className="mt-4 flex flex-wrap gap-2"><button type="button" onClick={() => void copy()} className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700">{copied ? <Check size={15}/> : <Copy size={15}/>} {copied ? text.copied : text.copy}</button><button type="button" onClick={() => { saveText(makeSummary(result)); setMessage(text.downloadMessage); }} className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700"><Download size={15}/>{text.download}</button></div><p className="mt-3 text-xs text-amber-800">{text.fileNote}</p></> : <p className="mt-3 rounded-xl bg-slate-50 p-4 text-sm text-slate-500">{text.empty}</p>}
      {message && <p role="status" className="mt-3 text-sm text-slate-700">{message}</p>}
    </section>
  </section>;
}
