import { useState } from 'react';
import { Check, Copy, Hash, RotateCcw, Sparkles } from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';
import { toTerbilang } from '../../utils/terbilang.mjs';

export function TerbilangTool() {
  const { language } = useLanguage();
  const en = language === 'en';
  const [value, setValue] = useState('');
  const [rupiah, setRupiah] = useState(false);
  const [result, setResult] = useState('');
  const [message, setMessage] = useState('');
  const [copied, setCopied] = useState(false);
  const labels = en
    ? { title: 'Number to Words', steps: 'Enter a number, choose whether to add “rupiah”, then convert or try the example.', input: 'Number (Indonesian format)', example: 'Try with example', convert: 'Convert', rupiah: 'Add “rupiah” at the end', reset: 'Reset', empty: 'The words will appear here.', local: 'Runs locally. Your number is not saved or sent.', max: 'Up to 15 integer digits and 6 decimal digits.', error: 'Check the number format. Use dots for thousands and a comma for decimals.', copy: 'Copy result', copied: 'Copied', copyError: 'Clipboard is unavailable. Select and copy the result manually.' }
    : { title: 'Terbilang', steps: 'Masukkan angka, pilih apakah ingin menambahkan kata “rupiah”, lalu ubah atau coba contoh.', input: 'Angka (format Indonesia)', example: 'Coba dengan contoh', convert: 'Ubah ke kata', rupiah: 'Tambahkan “rupiah” di akhir', reset: 'Reset', empty: 'Hasil kata akan muncul di sini.', local: 'Diproses lokal. Angka tidak disimpan atau dikirim.', max: 'Maksimal 15 digit bilangan bulat dan 6 digit desimal.', error: 'Periksa format angka. Gunakan titik untuk ribuan dan koma untuk desimal.', copy: 'Salin hasil', copied: 'Tersalin', copyError: 'Clipboard tidak tersedia. Pilih hasil lalu salin secara manual.' };
  const convert = (next = value, withRupiah = rupiah) => { setValue(next); try { setResult(toTerbilang(next, { rupiah: withRupiah })); setMessage(''); setCopied(false); } catch { setResult(''); setMessage(labels.error); } };
  const reset = () => { setValue(''); setResult(''); setMessage(''); setCopied(false); setRupiah(false); };
  const copy = async () => { try { await navigator.clipboard.writeText(result); setCopied(true); setMessage(labels.copied); } catch { setMessage(labels.copyError); } };
  return <section className="mx-auto max-w-3xl space-y-5">
    <header className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7"><div className="flex items-center gap-3"><Hash size={28} className="text-blue-700"/><div><h1 className="text-2xl font-bold text-slate-900">{labels.title}</h1><p className="mt-1 text-sm text-slate-600">{labels.steps}</p></div></div><p className="mt-4 rounded-xl bg-blue-50 p-3 text-xs leading-5 text-blue-900">{labels.local} {labels.max}</p></header>
    <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <label className="block text-sm font-medium text-slate-700">{labels.input}<input aria-label={labels.input} value={value} onChange={(e) => setValue(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') convert(); }} inputMode="decimal" placeholder="2.500.000.250 atau 1,5" className="mt-2 block w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"/></label>
      <label className="flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" checked={rupiah} onChange={(e) => { const checked = e.target.checked; setRupiah(checked); if (value) convert(value, checked); }} className="rounded border-slate-300"/>{labels.rupiah}</label>
      <div className="flex flex-wrap gap-2"><button type="button" onClick={() => convert()} className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800"><Sparkles size={16}/>{labels.convert}</button><button type="button" onClick={() => convert('2.500.000.250')} className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700">{labels.example}</button><button type="button" onClick={reset} className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700"><RotateCcw size={16}/>{labels.reset}</button></div>
      <div className="min-h-20 rounded-xl border border-slate-200 bg-slate-50 p-4" aria-live="polite">{result || <span className="text-sm text-slate-500">{labels.empty}</span>}</div>
      {result && <button type="button" onClick={() => void copy()} className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700">{copied ? <Check size={16}/> : <Copy size={16}/>} {copied ? labels.copied : labels.copy}</button>}
      {message && <p role="status" className="text-sm text-slate-600">{message}</p>}
    </section>
  </section>;
}
