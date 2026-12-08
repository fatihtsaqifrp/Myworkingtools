import { useState } from 'react';
import { Check, Clock3, Copy, Dices, RotateCcw, Sparkles } from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';
import { convertEpoch, makeUuids, parseCron } from '../../utils/dev-utilities.mjs';

type Tab = 'timestamp' | 'uuid' | 'cron';
const ZONES = ['UTC', 'Asia/Jakarta', 'Asia/Singapore', 'Asia/Tokyo', 'Europe/London', 'America/New_York'];

export function DevUtilitiesTool() {
  const { language } = useLanguage(); const en = language === 'en';
  const [tab, setTab] = useState<Tab>('timestamp'); const [epoch, setEpoch] = useState(''); const [unit, setUnit] = useState<'auto' | 'seconds' | 'milliseconds'>('auto'); const [zone, setZone] = useState(Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC');
  const [uuidCount, setUuidCount] = useState('5'); const [cron, setCron] = useState('*/15 * * * *'); const [result, setResult] = useState(''); const [message, setMessage] = useState(''); const [copied, setCopied] = useState(false);
  const label = en ? { title: 'Timestamp, UUID, and Cron', steps: 'Choose a utility, enter a value or try the example, then copy the local result.', timestamp: 'Timestamp', uuid: 'UUID', cron: 'Cron', epoch: 'Epoch seconds or milliseconds', unit: 'Interpret as', automatic: 'Auto detect', seconds: 'Seconds', milliseconds: 'Milliseconds', zone: 'Time zone', count: 'How many UUIDs (1–500)', expression: 'Cron expression (minute hour day month weekday)', example: 'Try with example', run: 'Convert / Generate / Explain', reset: 'Reset', copy: 'Copy result', copied: 'Copied', empty: 'Your result will appear here.', local: 'All calculations happen locally. No input is saved or sent.', error: 'Check the input and try again.', invalidZone: 'This time zone is not recognized by your browser.', fieldLabels: ['minute', 'hour', 'day of month', 'month', 'day of week'] }
    : { title: 'Timestamp, UUID, dan Cron', steps: 'Pilih alat, masukkan nilai atau coba contoh, lalu salin hasil lokal.', timestamp: 'Timestamp', uuid: 'UUID', cron: 'Cron', epoch: 'Epoch detik atau milidetik', unit: 'Baca sebagai', automatic: 'Deteksi otomatis', seconds: 'Detik', milliseconds: 'Milidetik', zone: 'Zona waktu', count: 'Jumlah UUID (1–500)', expression: 'Ekspresi cron (menit jam tanggal bulan hari)', example: 'Coba dengan contoh', run: 'Ubah / Buat / Jelaskan', reset: 'Reset', copy: 'Salin hasil', copied: 'Tersalin', empty: 'Hasil akan muncul di sini.', local: 'Semua dihitung lokal. Input tidak disimpan atau dikirim.', error: 'Periksa input lalu coba lagi.', invalidZone: 'Zona waktu ini tidak dikenali browser.', fieldLabels: ['menit', 'jam', 'tanggal', 'bulan', 'hari dalam minggu'] };
  const execute = (sourceEpoch = epoch, sourceCount = uuidCount, sourceCron = cron) => {
    try {
      let value = '';
      if (tab === 'timestamp') {
        const converted = convertEpoch(sourceEpoch, unit);
        const local = new Intl.DateTimeFormat(en ? 'en-US' : 'id-ID', { dateStyle: 'full', timeStyle: 'long', timeZone: zone }).format(new Date(converted.milliseconds));
        value = `Epoch: ${converted.seconds} s / ${converted.milliseconds} ms\nISO: ${converted.iso}\n${zone}: ${local}`;
      } else if (tab === 'uuid') {
        const generated = makeUuids(Number(sourceCount)); value = generated.join('\n');
      } else {
        const dates = parseCron(sourceCron);
        value = `${en ? 'Five-field cron' : 'Cron lima kolom'}: ${sourceCron}\n${label.fieldLabels.map((field, i) => `${i + 1}. ${field}`).join('\n')}\n\n${dates.map((date, index) => `${index + 1}. ${new Intl.DateTimeFormat(en ? 'en-US' : 'id-ID', { dateStyle: 'medium', timeStyle: 'short' }).format(date)} (${Intl.DateTimeFormat().resolvedOptions().timeZone || 'local time'})`).join('\n')}`;
      }
      setResult(value); setMessage(''); setCopied(false);
    } catch (error) { setResult(''); setMessage(error instanceof RangeError && tab === 'timestamp' ? label.invalidZone : label.error); }
  };
  const reset = () => { setEpoch(''); setUuidCount('5'); setCron('*/15 * * * *'); setResult(''); setMessage(''); setCopied(false); };
  const example = () => { if (tab === 'timestamp') { setEpoch('1700000000'); execute('1700000000'); } else if (tab === 'uuid') { setUuidCount('3'); execute(epoch, '3'); } else { setCron('0 9 * * 1-5'); execute(epoch, uuidCount, '0 9 * * 1-5'); } };
  const copy = async () => { try { await navigator.clipboard.writeText(result); setCopied(true); setMessage(label.copied); } catch { setMessage(label.error); } };
  const tabs: Tab[] = ['timestamp', 'uuid', 'cron'];
  return <section className="mx-auto max-w-3xl space-y-5">
    <header className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7"><div className="flex items-center gap-3"><Clock3 size={28} className="text-blue-700"/><div><h1 className="text-2xl font-bold text-slate-900">{label.title}</h1><p className="mt-1 text-sm text-slate-600">{label.steps}</p></div></div><p className="mt-4 rounded-xl bg-blue-50 p-3 text-xs leading-5 text-blue-900">{label.local}</p></header>
    <div className="flex flex-wrap gap-2" role="tablist" aria-label={label.title}>{tabs.map((item) => <button key={item} type="button" role="tab" aria-selected={tab === item} onClick={() => { setTab(item); setResult(''); setMessage(''); }} className={`rounded-lg border px-4 py-2 text-sm font-semibold ${tab === item ? 'border-blue-700 bg-blue-700 text-white' : 'border-slate-300 bg-white text-slate-700'}`}>{label[item]}</button>)}</div>
    <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      {tab === 'timestamp' && <><label className="block text-sm font-medium text-slate-700">{label.epoch}<input aria-label={label.epoch} value={epoch} onChange={(e) => setEpoch(e.target.value)} inputMode="numeric" placeholder="1700000000" className="mt-2 block w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"/></label><div className="grid gap-3 sm:grid-cols-2"><label className="text-sm font-medium text-slate-700">{label.unit}<select value={unit} onChange={(e) => setUnit(e.target.value as typeof unit)} className="mt-2 block w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"><option value="auto">{label.automatic}</option><option value="seconds">{label.seconds}</option><option value="milliseconds">{label.milliseconds}</option></select></label><label className="text-sm font-medium text-slate-700">{label.zone}<select value={zone} onChange={(e) => setZone(e.target.value)} className="mt-2 block w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm">{[...new Set([zone, ...ZONES])].map((item) => <option key={item}>{item}</option>)}</select></label></div></>}
      {tab === 'uuid' && <label className="block text-sm font-medium text-slate-700">{label.count}<input type="number" min="1" max="500" value={uuidCount} onChange={(e) => setUuidCount(e.target.value)} className="mt-2 block w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"/></label>}
      {tab === 'cron' && <><label className="block text-sm font-medium text-slate-700">{label.expression}<input aria-label={label.expression} value={cron} onChange={(e) => setCron(e.target.value)} placeholder="0 9 * * 1-5" className="mt-2 block w-full rounded-lg border border-slate-300 px-3 py-2.5 font-mono text-sm"/></label><p className="text-xs text-slate-500">{en ? 'Supports numbers, *, lists, ranges, and steps. Month/day names and special macros are not supported.' : 'Mendukung angka, *, daftar, rentang, dan langkah. Nama bulan/hari serta makro khusus belum didukung.'}</p></>}
      <div className="flex flex-wrap gap-2"><button type="button" onClick={() => execute()} className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800"><Sparkles size={16}/>{label.run}</button><button type="button" onClick={example} className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700">{label.example}</button><button type="button" onClick={reset} className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700"><RotateCcw size={16}/>{label.reset}</button></div>
      <pre className="min-h-20 whitespace-pre-wrap break-words rounded-xl border border-slate-200 bg-slate-50 p-4 font-sans text-sm" aria-live="polite">{result || label.empty}</pre>{result && <button type="button" onClick={() => void copy()} className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700">{copied ? <Check size={16}/> : <Copy size={16}/>} {copied ? label.copied : label.copy}</button>}{message && <p role="status" className="text-sm text-slate-600">{message}</p>}
    </section>
  </section>;
}
