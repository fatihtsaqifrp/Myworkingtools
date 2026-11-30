import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Bot, CheckCircle2, Download, FileSpreadsheet, LoaderCircle, Sparkles, Upload, Play, Square, RefreshCw } from 'lucide-react';
import { requestAi } from '../../utils/ai-request';

type SheetInfo = { name: string; headers: string[]; entries: number; required: string[] };
type WorkerReply = { id: number; ok: boolean; result?: unknown; error?: string };
type Draft = Record<string, string>;
type AutomationSummary = Record<string, { total: number; invalid: number }>;

export function IlogbookHealthTool() {
  const workerRef = useRef<Worker | null>(null);
  const pendingRef = useRef(new Map<number, { resolve: (value: unknown) => void; reject: (error: Error) => void }>());
  const sequenceRef = useRef(0);
  const aiAbortRef = useRef<AbortController | null>(null);
  const [sheets, setSheets] = useState<SheetInfo[]>([]);
  const [codebook, setCodebook] = useState<Record<string, string[]>>({});
  const [diagnoses, setDiagnoses] = useState<string[]>([]);
  const [sheet, setSheet] = useState('');
  const [fileName, setFileName] = useState('');
  const [note, setNote] = useState('');
  const [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [consent, setConsent] = useState(false);
  const [tab, setTab] = useState<'template' | 'automation'>('template');
  const [automationReady, setAutomationReady] = useState(false);
  const [automationUploading, setAutomationUploading] = useState(false);
  const [automationSummary, setAutomationSummary] = useState<AutomationSummary | null>(null);
  const [automationSheet, setAutomationSheet] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [captcha, setCaptcha] = useState('');
  const [captchaImage, setCaptchaImage] = useState('');
  const [loggedIn, setLoggedIn] = useState(false);
  const [automationBusy, setAutomationBusy] = useState(false);
  const [dryRun, setDryRun] = useState(true);
  const [fromRow, setFromRow] = useState(2);
  const [toRow, setToRow] = useState(9999);
  const [automationLogs, setAutomationLogs] = useState<string[]>([]);
  const [automationError, setAutomationError] = useState('');
  const keepAliveRef = useRef<number | null>(null);

  useEffect(() => {
    const worker = new Worker(new URL('../../workers/ilogbook.worker.ts', import.meta.url), { type: 'module' });
    workerRef.current = worker;
    worker.onmessage = (event: MessageEvent<WorkerReply>) => {
      const pending = pendingRef.current.get(event.data.id);
      if (!pending) return;
      pendingRef.current.delete(event.data.id);
      if (event.data.ok) pending.resolve(event.data.result);
      else pending.reject(new Error(event.data.error || 'Pemrosesan workbook gagal.'));
    };
    worker.onerror = () => {
      for (const pending of pendingRef.current.values()) pending.reject(new Error('Web Worker gagal memproses workbook.'));
      pendingRef.current.clear();
    };
    return () => {
      worker.terminate();
      for (const pending of pendingRef.current.values()) pending.reject(new Error('Fitur ditutup.'));
      pendingRef.current.clear();
      aiAbortRef.current?.abort();
    };
  }, []);

  const workerCall = (message: Record<string, unknown>, transfer: Transferable[] = []) => new Promise<unknown>((resolve, reject) => {
    const id = ++sequenceRef.current;
    pendingRef.current.set(id, { resolve, reject });
    workerRef.current?.postMessage({ ...message, id }, transfer);
  });

  const loadFile = async (file?: File) => {
    if (!file) return false;
    setError(''); setStatus('Membaca workbook di browser…'); setSheets([]); setDraft(null); setFileName(file.name);
    try {
      const buffer = await file.arrayBuffer();
      const result = await workerCall({ type: 'load', buffer }, [buffer]) as { sheets: SheetInfo[]; codebook: Record<string, string[]>; diagnoses: string[] };
      if (!result.sheets.length) throw new Error('Workbook tidak berisi sheet logbook yang dikenali.');
      setSheets(result.sheets); setCodebook(result.codebook); setDiagnoses(result.diagnoses); setSheet(result.sheets[0].name);
      setAutomationReady(false); setAutomationSummary(null);
      setStatus(`${result.sheets.length} sheet logbook siap. Workbook diproses lokal di browser.`);
      return true;
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Workbook gagal dibaca.'); setStatus(''); return false; }
  };

  const uploadAutomationWorkbook = async () => {
    setAutomationError(''); setAutomationUploading(true);
    try {
      const data = await workerCall({ type: 'export' }) as ArrayBuffer;
      const form = new FormData();
      form.append('file', new Blob([data], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), fileName || 'TEMPLATE_iLOGBOOK.xlsx');
      const response = await fetch('/api/ilogbook/upload', { method: 'POST', body: form });
      const result = await response.json();
      if (!response.ok || result.ok === false) throw new Error(result.error || 'Workbook gagal disiapkan untuk otomasi.');
      const summary = (result.summary || result) as AutomationSummary;
      setAutomationSummary(summary); setAutomationSheet(Object.keys(summary).find((name) => summary[name]?.total) || Object.keys(summary)[0] || ''); setAutomationReady(true);
      setAutomationLogs((current) => [`Workbook ${fileName || 'iLogbook'} siap diotomasi.`, ...current].slice(0, 80));
    } catch (cause) { setAutomationError(cause instanceof Error ? cause.message : 'Workbook gagal diunggah.'); }
    finally { setAutomationUploading(false); }
  };

  useEffect(() => {
    if (tab !== 'automation') return;
    const events = new EventSource('/api/ilogbook/events');
    events.onmessage = (event) => {
      try {
        const payload = JSON.parse(event.data) as { message?: string; log?: string; type?: string; text?: string; msg?: string; t?: string };
        const line = [payload.t, payload.message || payload.log || payload.text || payload.msg].filter(Boolean).join(' · ') || event.data;
        setAutomationLogs((current) => [line, ...current].slice(0, 80));
        if (/selesai|dihentikan|gagal/i.test(line)) { setAutomationBusy(false); if (keepAliveRef.current) window.clearInterval(keepAliveRef.current); keepAliveRef.current = null; }
      } catch { setAutomationLogs((current) => [event.data, ...current].slice(0, 80)); }
    };
    void fetch('/api/ilogbook/login/status').then((response) => response.json()).then((result) => setLoggedIn(Boolean(result.loggedIn || result.logged))).catch(() => {});
    return () => { events.close(); if (keepAliveRef.current) window.clearInterval(keepAliveRef.current); keepAliveRef.current = null; };
  }, [tab]);

  const automationPost = async (path: string, body: Record<string, unknown> = {}) => {
    const response = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const result = await response.json();
    if (!response.ok || result.ok === false) throw new Error(result.error || 'Permintaan otomasi gagal.');
    return result;
  };

  const startLogin = async () => {
    setAutomationError('');
    try { const result = await automationPost('/api/ilogbook/login/start', { username, password }); setCaptchaImage(result.captcha || ''); setPassword(''); }
    catch (cause) { setAutomationError(cause instanceof Error ? cause.message : 'Login gagal dimulai.'); }
  };
  const refreshCaptcha = async () => {
    setAutomationError('');
    try { const result = await automationPost('/api/ilogbook/login/captcha-refresh'); setCaptchaImage(result.captcha || ''); }
    catch (cause) { setAutomationError(cause instanceof Error ? cause.message : 'Captcha gagal dimuat ulang.'); }
  };
  const submitCaptcha = async () => {
    setAutomationError('');
    try { const response = await fetch('/api/ilogbook/login/submit', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ captcha }) }); const result = await response.json(); if (result.captcha) setCaptchaImage(result.captcha); if (!response.ok || result.ok === false) throw new Error(result.error || 'Verifikasi captcha gagal.'); setLoggedIn(true); setCaptcha(''); }
    catch (cause) { setAutomationError(cause instanceof Error ? cause.message : 'Verifikasi captcha gagal.'); }
  };
  const runAutomation = async () => {
    if (!automationSheet || !loggedIn) return;
    if (!window.confirm(dryRun ? 'Jalankan simulasi otomasi? Data tidak akan dikirim.' : 'Jalankan otomasi dan kirim baris terpilih ke iLogbook?')) return;
    setAutomationError('');
    try {
      const result = await automationPost('/api/ilogbook/run', { sheet: automationSheet, from: fromRow, to: toRow, dryRun });
      setAutomationBusy(true); setAutomationLogs((current) => [`Otomasi dimulai (${result.total ?? 'baris'} baris).`, ...current].slice(0, 80));
      keepAliveRef.current = window.setInterval(() => { void fetch('/api/health').catch(() => {}); }, 180000);
    } catch (cause) { setAutomationError(cause instanceof Error ? cause.message : 'Otomasi gagal dimulai.'); }
  };
  const stopAutomation = async () => {
    try { await automationPost('/api/ilogbook/stop'); } catch (cause) { setAutomationError(cause instanceof Error ? cause.message : 'Otomasi tidak dapat dihentikan.'); }
    setAutomationBusy(false); if (keepAliveRef.current) window.clearInterval(keepAliveRef.current); keepAliveRef.current = null;
  };

  const generateDraft = async () => {
    const selected = sheets.find((item) => item.name === sheet);
    if (!selected || !note.trim() || !consent) return;
    setBusy(true); setError(''); setStatus('Meminta Gemini menyusun draft…'); setDraft(null);
    const controller = new AbortController(); aiAbortRef.current = controller;
    try {
      const prompt = [
        'Tugas: ubah catatan klinis pengguna menjadi SATU objek JSON untuk satu baris logbook internship.',
        'Keluarkan hanya JSON object, tanpa markdown atau komentar. Gunakan semua kolom schema; isi string kosong jika informasi tidak disebutkan. Jangan menebak tanggal, identitas, hasil pemeriksaan, diagnosis, atau terapi. Jangan menambahkan nasihat klinis.',
        'Pertahankan teks klinis apa adanya secara ringkas. Nilai pilihan dropdown harus dipilih persis dari opsi yang tersedia; jika tidak yakin, kosongkan.',
        'Untuk diagnosis dan diagnosis_banding, pilih label persis dari master diagnosis workbook, pisahkan beberapa label dengan titik koma; jika tidak cocok, kosongkan agar ditinjau manual.',
        `Sheet: ${selected.name}. Schema/kolom: ${JSON.stringify(selected.headers)}. Field wajib: ${JSON.stringify(selected.required)}. Opsi dropdown dari workbook: ${JSON.stringify(codebook)}. Label diagnosis: ${JSON.stringify(diagnoses)}.`,
      ].join('\n');
      const response = await requestAi('/api/ai/finance', { prompt, context: JSON.stringify({ catatan: note.trim().slice(0, 12000), sheet: selected.name }) }, controller.signal);
      const json = response.match(/\{[\s\S]*\}/)?.[0];
      if (!json) throw new Error('Gemini tidak mengembalikan objek JSON. Coba buat draft lagi.');
      const parsed = JSON.parse(json) as Record<string, unknown>;
      const clean: Draft = Object.fromEntries(selected.headers.map((header) => [header, String(parsed[header] ?? '').trim()]));
      setDraft(clean); setStatus('Periksa dan edit seluruh field sebelum menambahkan draft ke workbook.');
    } catch (cause) {
      if (!(cause instanceof Error && cause.name === 'AbortError')) setError(cause instanceof Error ? cause.message : 'Draft AI gagal dibuat.');
      setStatus('');
    } finally { setBusy(false); aiAbortRef.current = null; }
  };

  const appendDraft = async () => {
    if (!draft) return;
    setError('');
    try {
      await workerCall({ type: 'append', sheet, row: draft });
      setSheets((current) => current.map((item) => item.name === sheet ? { ...item, entries: item.entries + 1 } : item));
      setAutomationReady(false);
      setDraft(null); setNote(''); setStatus('Draft ditambahkan. Unduh workbook untuk menyimpan perubahan.');
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Draft tidak dapat ditambahkan.'); }
  };

  const downloadWorkbook = async () => {
    setError('');
    try {
      const data = await workerCall({ type: 'export' }) as ArrayBuffer;
      const url = URL.createObjectURL(new Blob([data], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
      const anchor = document.createElement('a'); anchor.href = url; anchor.download = fileName.replace(/\.xlsx?$/i, '') + '-draft.xlsx'; anchor.click();
      URL.revokeObjectURL(url); setStatus('Workbook hasil berhasil diunduh.');
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Workbook tidak dapat diekspor.'); }
  };

  const active = sheets.find((item) => item.name === sheet);
  return <div className="mx-auto max-w-5xl space-y-5">
    <header className="rounded-2xl border border-teal-100 bg-gradient-to-br from-teal-50 via-white to-cyan-50 p-5 sm:p-7">
      <p className="text-xs font-bold uppercase tracking-wider text-teal-700">Kesehatan · iLogbook</p>
      <h1 className="mt-2 text-2xl font-bold text-slate-950">Draft logbook dari catatan</h1>
      <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600">Workbook dibaca, divalidasi, dan diekspor di browser. Gemini membantu memetakan catatan ke kolom; periksa dan koreksi draft sebelum menyimpannya.</p>
    </header>

    <nav className="grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1" aria-label="Alur iLogbook">
      <button type="button" onClick={() => setTab('template')} className={`rounded-lg px-4 py-3 text-sm font-semibold ${tab === 'template' ? 'bg-white text-teal-800 shadow-sm' : 'text-slate-600'}`}>1. Buat template dengan AI</button>
      <button type="button" onClick={() => { setTab('automation'); if (sheets.length && !automationReady) void uploadAutomationWorkbook(); }} className={`rounded-lg px-4 py-3 text-sm font-semibold ${tab === 'automation' ? 'bg-white text-teal-800 shadow-sm' : 'text-slate-600'}`}>2. Jalankan otomasi</button>
    </nav>

    {tab === 'template' && <>
    <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <div className="flex items-start gap-3"><FileSpreadsheet className="mt-0.5 text-emerald-700"/><div><h2 className="font-semibold text-slate-900">1. Buka workbook iLogbook</h2><p className="mt-1 text-xs text-slate-500">Pilih template atau workbook milikmu. File tidak diunggah ke server.</p></div></div>
      <div className="grid gap-3 sm:grid-cols-2"><a href="/templates/ilogbook/TEMPLATE_iLOGBOOK.xlsx" download className="flex items-center justify-center gap-2 rounded-xl border border-teal-200 bg-teal-50 px-4 py-4 text-sm font-semibold text-teal-800"><Download size={16}/> Unduh template iLogbook</a><label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-4 text-sm font-semibold text-slate-700 hover:border-teal-400 hover:bg-teal-50"><Upload size={17}/> Pilih file Excel (.xlsx)<input type="file" accept=".xlsx,.xls" className="sr-only" onChange={(event) => void loadFile(event.target.files?.[0])}/></label></div>
      {fileName && <p className="text-xs text-slate-600">Workbook: <strong>{fileName}</strong></p>}
      {sheets.length > 0 && <div className="flex flex-wrap gap-2">{sheets.map((item) => <button key={item.name} type="button" onClick={() => { setSheet(item.name); setDraft(null); }} className={`rounded-lg border px-3 py-2 text-xs font-semibold ${sheet === item.name ? 'border-teal-600 bg-teal-50 text-teal-800' : 'border-slate-200 text-slate-600'}`}>{item.name} <span className="font-normal">({item.entries} baris)</span></button>)}</div>}
    </section>

    {active && <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <div><h2 className="font-semibold text-slate-900">2. Buat satu draft untuk {sheet}</h2><p className="mt-1 text-xs leading-5 text-slate-500">Pisahkan setiap pasien/aktivitas menjadi permintaan tersendiri. Jangan masukkan nama lengkap atau informasi identitas yang tidak diperlukan.</p></div>
      <textarea value={note} onChange={(event) => setNote(event.target.value)} maxLength={12000} rows={7} placeholder="Tempel catatan yang akan dipetakan ke workbook…" className="w-full rounded-xl border border-slate-300 px-3 py-3 text-sm leading-6 outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100"/>
      <label className="flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-xs leading-5 text-amber-900"><input type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} className="mt-1"/><span>Saya setuju mengirim catatan di atas ke Gemini melalui server untuk membuat draft. Catatan kesehatan dapat berisi data sensitif; hapus identitas pasien terlebih dahulu.</span></label>
      <button type="button" disabled={busy || !consent || !note.trim()} onClick={() => void generateDraft()} className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{busy ? <LoaderCircle size={16} className="animate-spin"/> : <Sparkles size={16}/>} {busy ? 'Membuat draft…' : 'Buat draft dengan Gemini'}</button>
      {busy && <button type="button" onClick={() => aiAbortRef.current?.abort()} className="ml-3 text-xs font-semibold text-teal-700 underline">Batalkan</button>}
      {draft && <div className="space-y-3 rounded-xl border border-teal-100 bg-teal-50/40 p-3 sm:p-4"><h3 className="font-semibold text-slate-900">Tinjau dan edit draft</h3><div className="grid gap-3 sm:grid-cols-2">{active.headers.map((header) => <label key={header} className="block"><span className="mb-1 block text-xs font-medium text-slate-600">{header}{active.required.includes(header) ? ' · wajib' : ''}</span>{codebook[header]?.length ? <select value={draft[header] ?? ''} onChange={(event) => setDraft({ ...draft, [header]: event.target.value })} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"><option value="">Pilih…</option>{codebook[header].map((option) => <option key={option} value={option}>{option}</option>)}</select> : <textarea rows={header.length > 14 || (draft[header]?.length ?? 0) > 70 ? 3 : 1} value={draft[header] ?? ''} onChange={(event) => setDraft({ ...draft, [header]: event.target.value })} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"/>}</label>)}</div><button type="button" onClick={() => void appendDraft()} className="rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white">Tambahkan draft ke workbook</button></div>}
      {sheets.some((item) => item.entries > 0) && <button type="button" onClick={() => void downloadWorkbook()} className="inline-flex items-center gap-2 rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700"><Download size={16}/> Unduh workbook hasil</button>}
    </section>}

    </>}

    {tab === 'automation' && <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <div><h2 className="font-semibold text-slate-900">Otomasi logbook</h2><p className="mt-1 text-sm leading-6 text-slate-600">Pilih sheet, login ke iLogbook, masukkan CAPTCHA, lalu jalankan otomasi. Workbook hasil dari tab template dipilih otomatis.</p></div>
      {!automationReady ? <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-5 text-center"><p className="mb-3 text-sm text-slate-600">Pilih workbook Excel untuk menyiapkannya di otomasi.</p><label className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white"><Upload size={16}/> Pilih workbook<input type="file" accept=".xlsx,.xls" className="sr-only" onChange={async (event) => { const file = event.target.files?.[0]; if (await loadFile(file)) await uploadAutomationWorkbook(); }}/></label></div> : <>
        {automationUploading && <p className="text-sm text-teal-700">Menyiapkan workbook di server otomasi…</p>}
        <label className="block text-sm font-medium text-slate-700">Sheet tujuan<select value={automationSheet} onChange={(event) => setAutomationSheet(event.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5">{Object.entries(automationSummary || {}).map(([name, info]) => <option key={name} value={name} disabled={!info.total}>{name} · {info.total} baris{info.invalid ? ` · ${info.invalid} perlu diperiksa` : ''}</option>)}</select></label>
        <div className="rounded-xl border border-slate-200 p-4"><h3 className="font-semibold text-slate-900">Login iLogbook</h3>{loggedIn ? <p className="mt-2 flex items-center gap-2 text-sm text-emerald-700"><CheckCircle2 size={16}/> Login berhasil, sesi browser siap.</p> : <>
          <div className="mt-3 grid gap-3 sm:grid-cols-2"><label className="text-xs font-medium text-slate-600">Username / email<input value={username} onChange={(event) => setUsername(event.target.value)} autoComplete="username" className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"/></label><label className="text-xs font-medium text-slate-600">Password iLogbook<input type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="current-password" className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"/></label></div>
          <button type="button" disabled={!username.trim() || !password} onClick={() => void startLogin()} className="mt-3 rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">Ambil CAPTCHA</button>
          {captchaImage && <div className="mt-4 flex flex-wrap items-center gap-3"><img src={`data:image/png;base64,${captchaImage}`} alt="CAPTCHA iLogbook" className="h-14 rounded border bg-white"/><button type="button" onClick={() => void refreshCaptcha()} className="inline-flex items-center gap-1 rounded-lg border px-3 py-2 text-xs font-semibold"><RefreshCw size={14}/> Muat ulang</button><label className="text-xs font-medium text-slate-600">Kode CAPTCHA<input value={captcha} onChange={(event) => setCaptcha(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') void submitCaptcha(); }} className="mt-1 block rounded-lg border border-slate-300 px-3 py-2 text-sm"/></label><button type="button" disabled={!captcha.trim()} onClick={() => void submitCaptcha()} className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">Masuk</button></div>}
        </>}</div>
        <div className="grid gap-3 sm:grid-cols-3"><label className="text-xs font-medium text-slate-600">Dari baris<input type="number" min="1" value={fromRow} onChange={(event) => setFromRow(Number(event.target.value))} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"/></label><label className="text-xs font-medium text-slate-600">Sampai baris<input type="number" min={fromRow} value={toRow} onChange={(event) => setToRow(Number(event.target.value))} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"/></label><label className="flex items-center gap-2 rounded-lg bg-amber-50 p-3 text-xs leading-5 text-amber-900"><input type="checkbox" checked={dryRun} onChange={(event) => setDryRun(event.target.checked)}/> Mode uji: simpan sebagai draft, belum submit final</label></div>
        <div className="flex flex-wrap gap-2">{automationBusy ? <button type="button" onClick={() => void stopAutomation()} className="inline-flex items-center gap-2 rounded-xl bg-rose-700 px-4 py-2.5 text-sm font-semibold text-white"><Square size={15}/> Hentikan</button> : <button type="button" disabled={!loggedIn || !automationSheet || automationUploading} onClick={() => void runAutomation()} className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50"><Play size={16}/> Jalankan otomasi</button>}<button type="button" disabled={automationUploading} onClick={() => void uploadAutomationWorkbook()} className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700">Perbarui workbook dari template</button></div>
        <div className="rounded-xl bg-slate-950 p-4 text-xs text-slate-100"><h3 className="mb-2 font-semibold">Aktivitas otomasi</h3><div className="max-h-52 space-y-1 overflow-auto">{automationLogs.length ? automationLogs.map((line, index) => <p key={`${index}-${line}`} className="break-words">{line}</p>) : <p className="text-slate-400">Log proses akan tampil di sini.</p>}</div></div>
      </>}
    </section>}

    {automationError && tab === 'automation' && <p role="alert" className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800"><AlertTriangle size={15}/>{automationError}</p>}

    {status && <p role="status" className="flex items-center gap-2 rounded-xl border border-emerald-100 bg-emerald-50 p-3 text-xs text-emerald-800"><CheckCircle2 size={15}/>{status}</p>}
    {error && <p role="alert" className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800"><AlertTriangle size={15}/>{error}</p>}
    {tab === 'template' && <section className="rounded-2xl border border-slate-200 bg-white p-4 text-xs leading-5 text-slate-600"><h2 className="mb-2 flex items-center gap-2 font-semibold text-slate-900"><Bot size={16}/> Batas alur browser</h2><p>Web Worker memproses Excel lokal dan Gemini hanya dipanggil setelah persetujuan. Saat berpindah ke tab otomasi, workbook dikirim ke server Render untuk browser otomasi. Login dan CAPTCHA tetap Anda isi sendiri; periksa draft sebelum menjalankan submit.</p></section>}
  </div>;
}
