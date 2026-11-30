import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Bot, CheckCircle2, Download, FileSpreadsheet, LoaderCircle, Sparkles, Upload } from 'lucide-react';
import { requestAi } from '../../utils/ai-request';

type SheetInfo = { name: string; headers: string[]; entries: number; required: string[] };
type WorkerReply = { id: number; ok: boolean; result?: unknown; error?: string };
type Draft = Record<string, string>;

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
    if (!file) return;
    setError(''); setStatus('Membaca workbook di browser…'); setSheets([]); setDraft(null); setFileName(file.name);
    try {
      const buffer = await file.arrayBuffer();
      const result = await workerCall({ type: 'load', buffer }, [buffer]) as { sheets: SheetInfo[]; codebook: Record<string, string[]>; diagnoses: string[] };
      if (!result.sheets.length) throw new Error('Workbook tidak berisi sheet logbook yang dikenali.');
      setSheets(result.sheets); setCodebook(result.codebook); setDiagnoses(result.diagnoses); setSheet(result.sheets[0].name);
      setStatus(`${result.sheets.length} sheet logbook siap. Workbook diproses lokal di browser.`);
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Workbook gagal dibaca.'); setStatus(''); }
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

    <section className="flex flex-col gap-3 rounded-2xl border border-teal-200 bg-teal-50 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5"><div><h2 className="font-semibold text-teal-950">Lanjutkan ke otomasi iLogbook</h2><p className="mt-1 text-xs leading-5 text-teal-900">Unduh workbook hasil, buka otomasi di aplikasi ini, lalu unggah workbook dan login dengan CAPTCHA. Browser iLogbook berjalan headless di Render.</p></div><a href="/ilogbook-automation/" target="_blank" rel="noreferrer" className="shrink-0 rounded-xl bg-teal-800 px-4 py-2.5 text-center text-sm font-semibold text-white">Buka otomasi</a></section>

    {status && <p role="status" className="flex items-center gap-2 rounded-xl border border-emerald-100 bg-emerald-50 p-3 text-xs text-emerald-800"><CheckCircle2 size={15}/>{status}</p>}
    {error && <p role="alert" className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800"><AlertTriangle size={15}/>{error}</p>}
    <section className="rounded-2xl border border-slate-200 bg-white p-4 text-xs leading-5 text-slate-600"><h2 className="mb-2 flex items-center gap-2 font-semibold text-slate-900"><Bot size={16}/> Batas alur browser</h2><p>Web Worker memproses Excel lokal dan Gemini hanya dipanggil setelah persetujuan. Login, captcha, pemeriksaan hasil, dan pengiriman logbook dilakukan sendiri di situs iLogbook; browser aplikasi tidak mengendalikan tab atau mengirim form ke situs tersebut. Periksa ulang ketepatan klinis dan kebijakan penggunaan sebelum memakai hasil.</p></section>
  </div>;
}
