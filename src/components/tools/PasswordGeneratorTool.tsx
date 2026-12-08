import { useMemo, useState } from 'react';
import { Check, Copy, Download, KeyRound, RotateCcw, Sparkles } from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';
import { estimatePasswordEntropy, generatePassword, getPasswordAlphabet } from '../../utils/password-generator.mjs';

type Options = { length: number; lowercase: boolean; uppercase: boolean; numbers: boolean; symbols: boolean; excludeConfusing: boolean };
const INITIAL: Options = { length: 20, lowercase: true, uppercase: true, numbers: true, symbols: true, excludeConfusing: false };

function downloadText(name: string, value: string) {
  const url = URL.createObjectURL(new Blob([value], { type: 'text/plain;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function PasswordGeneratorTool() {
  const { language } = useLanguage();
  const isEnglish = language === 'en';
  const [options, setOptions] = useState<Options>(INITIAL);
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const [copied, setCopied] = useState(false);
  const labels = isEnglish
    ? { title: 'Password Generator', steps: '1. Choose a length and character types. 2. Generate a password. 3. Copy it or download the text file.', length: 'Length', lowercase: 'Lowercase letters', uppercase: 'Uppercase letters', numbers: 'Numbers', symbols: 'Symbols', excludeConfusing: 'Avoid characters that look alike (O, 0, I, l, 1)', generate: 'Generate password', example: 'Try with example', reset: 'Reset', copy: 'Copy', copied: 'Copied', download: 'Download .txt', strength: 'Estimated entropy', empty: 'Your password will appear here after you generate one.', local: 'Generated on this device. It is never sent or saved by this tool.', file: 'Downloaded text files are not encrypted. Store them carefully.', secure: 'A secure browser random source is unavailable. Open this page in a modern browser over HTTPS.', copyFailed: 'Could not copy. Select the password and copy it manually.', copyDone: 'Password copied to clipboard.', downloadDone: 'Password file downloaded.' }
    : { title: 'Pembuat Password', steps: '1. Pilih panjang dan jenis karakter. 2. Buat password. 3. Salin atau unduh sebagai file teks.', length: 'Panjang', lowercase: 'Huruf kecil', uppercase: 'Huruf besar', numbers: 'Angka', symbols: 'Simbol', excludeConfusing: 'Hindari karakter yang mirip (O, 0, I, l, 1)', generate: 'Buat password', example: 'Coba dengan contoh', reset: 'Reset', copy: 'Salin', copied: 'Tersalin', download: 'Unduh .txt', strength: 'Perkiraan entropi', empty: 'Password akan muncul di sini setelah kamu membuatnya.', local: 'Dibuat di perangkat ini. Password tidak dikirim atau disimpan oleh alat ini.', file: 'File teks yang diunduh tidak dienkripsi. Simpan dengan hati-hati.', secure: 'Sumber acak aman tidak tersedia. Buka halaman ini di browser modern melalui HTTPS.', copyFailed: 'Tidak dapat menyalin. Pilih password lalu salin secara manual.', copyDone: 'Password tersalin ke clipboard.', downloadDone: 'File password diunduh.' };
  const alphabetSize = useMemo(() => getPasswordAlphabet(options).length, [options]);
  const entropy = password ? estimatePasswordEntropy(password.length, alphabetSize) : 0;
  const update = (key: keyof Options, value: number | boolean) => setOptions((current) => ({ ...current, [key]: value }));
  const createPassword = (nextOptions = options) => {
    try {
      setPassword(generatePassword(nextOptions));
      setMessage('');
      setCopied(false);
    } catch (error) {
      const rawMessage = error instanceof Error ? error.message : '';
      setMessage(rawMessage.includes('Web Crypto') ? labels.secure : rawMessage.includes('panjang') || rawMessage.includes('antara') || rawMessage.includes('minimal') || rawMessage.includes('bilangan')
        ? (isEnglish ? 'Choose a valid length and enough characters for each selected type.' : 'Pilih panjang yang valid dan cukup untuk tiap jenis karakter.')
        : (isEnglish ? 'Choose at least one usable character type.' : 'Pilih setidaknya satu jenis karakter yang dapat digunakan.'));
    }
  };
  const useExample = () => { setOptions(INITIAL); createPassword(INITIAL); };
  const reset = () => { setOptions(INITIAL); setPassword(''); setMessage(''); setCopied(false); };
  const copy = async () => {
    if (!password) return;
    try { await navigator.clipboard.writeText(password); setCopied(true); setMessage(labels.copyDone); }
    catch { setCopied(false); setMessage(labels.copyFailed); }
  };
  const toggleOptions: { key: keyof Pick<Options, 'lowercase' | 'uppercase' | 'numbers' | 'symbols' | 'excludeConfusing'>; label: string }[] = [
    { key: 'lowercase', label: labels.lowercase }, { key: 'uppercase', label: labels.uppercase }, { key: 'numbers', label: labels.numbers }, { key: 'symbols', label: labels.symbols }, { key: 'excludeConfusing', label: labels.excludeConfusing },
  ];

  return <section className="mx-auto max-w-3xl space-y-5">
    <header className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
      <div className="flex items-center gap-3"><KeyRound className="text-blue-700" size={28}/><div><h1 className="text-2xl font-bold text-slate-900">{labels.title}</h1><p className="mt-1 text-sm text-slate-600">{labels.steps}</p></div></div>
      <p className="mt-4 rounded-xl bg-blue-50 p-3 text-xs leading-5 text-blue-900">{labels.local}</p>
    </header>
    <section className="grid gap-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:grid-cols-2 sm:p-6">
      <label className="text-sm font-medium text-slate-700">{labels.length}<span className="mt-2 flex items-center gap-3"><input aria-label={labels.length} type="range" min="4" max="128" value={options.length} onChange={(event) => update('length', Number(event.target.value))} className="w-full"/><input type="number" min="4" max="128" value={options.length} onChange={(event) => update('length', Number(event.target.value))} className="w-20 rounded-lg border border-slate-300 px-2 py-2 text-center text-sm"/></span><span className="mt-1 block text-xs text-slate-500">4–128</span></label>
      <fieldset className="space-y-2"><legend className="mb-2 text-sm font-medium text-slate-700">{isEnglish ? 'Character types' : 'Jenis karakter'}</legend>{toggleOptions.map(({ key, label }) => <label key={key} className="flex items-start gap-2 text-sm text-slate-700"><input type="checkbox" checked={options[key]} onChange={(event) => update(key, event.target.checked)} className="mt-0.5 rounded border-slate-300"/><span>{label}</span></label>)}</fieldset>
      <div className="flex flex-wrap gap-2 sm:col-span-2"><button type="button" onClick={() => createPassword()} className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800"><Sparkles size={16}/>{labels.generate}</button><button type="button" onClick={useExample} className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700">{labels.example}</button><button type="button" onClick={reset} className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700"><RotateCcw size={15}/>{labels.reset}</button></div>
    </section>
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6" aria-live="polite">
      <h2 className="text-sm font-semibold text-slate-800">{isEnglish ? 'Your password' : 'Password kamu'}</h2>
      {password ? <><output aria-label={isEnglish ? 'Generated password' : 'Password yang dibuat'} className="mt-3 block break-all rounded-xl bg-slate-50 p-4 font-mono text-lg font-semibold tracking-wide text-slate-900">{password}</output><p className="mt-3 text-xs text-slate-600">{labels.strength}: <strong>{entropy.toFixed(0)} bits</strong> · {password.length} {isEnglish ? 'characters' : 'karakter'}</p><div className="mt-4 flex flex-wrap gap-2"><button type="button" onClick={() => void copy()} className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700">{copied ? <Check size={15}/> : <Copy size={15}/>} {copied ? labels.copied : labels.copy}</button><button type="button" onClick={() => { downloadText('password.txt', password); setMessage(labels.downloadDone); }} className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700"><Download size={15}/>{labels.download}</button></div><p className="mt-3 text-xs text-amber-800">{labels.file}</p></> : <p className="mt-3 rounded-xl bg-slate-50 p-4 text-sm text-slate-500">{labels.empty}</p>}
      {message && <p role="status" className="mt-3 text-sm text-slate-700">{message}</p>}
    </section>
  </section>;
}
