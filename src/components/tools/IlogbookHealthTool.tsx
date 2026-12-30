import { BackButton } from '../common/BackButton';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Plus,
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  LoaderCircle,
  Sparkles,
  Upload,
} from 'lucide-react';
import { planNotes, prepareNotes, type NoteDraft } from '../../utils/ilogbook-notes';
import { checkLabels, diagnoses, diagnosisFields } from '../../utils/ilogbook-master';
import { IlogbookEntryPanel } from './IlogbookEntryPanel';
import { requestAi } from '../../utils/ai-request';

type SheetInfo = {
  missingReferrals: number[];
  name: string;
  headers: string[];
  entries: number;
  numbers: number[];
  required: string[];
};
type WorkerReply = { id: number; ok: boolean; result?: unknown; error?: string };
type Draft = Record<string, string>;

const templateUrl = '/templates/ilogbook/TEMPLATE_iLOGBOOK.xlsx?v=1.0.58.84';
async function fetchTemplate(signal?: AbortSignal) {
  const response = await fetch(templateUrl, { signal, cache: 'no-store' });
  const data = await response.arrayBuffer();
  if (!response.ok || new Uint8Array(data)[0] !== 80 || new Uint8Array(data)[1] !== 75)
    throw new Error('Template Excel tidak tersedia. Coba lagi atau pilih file sendiri.');
  return new File([data], 'TEMPLATE_iLOGBOOK.xlsx', {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}
function saveFile(blob: Blob, name: string) {
  const anchor = document.createElement('a');
  anchor.href = URL.createObjectURL(blob);
  anchor.download = name;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(anchor.href), 30000);
}

const sheetNames: Record<string, string> = {
  RS_UKP: 'Layanan perorangan',
  RS_TM: 'Tindakan medis',
  PKM_UKP: 'Layanan perorangan',
  PKM_TM: 'Tindakan medis',
  PKM_UKM: 'Kesehatan masyarakat',
};
const steps = [
  ['template', 'Catatan'],
  ['review', 'Tinjau'],
  ['entry', 'Otomasi'],
] as const;
type Step = (typeof steps)[number][0];
const primary =
  'inline-flex items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-3 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50';
const secondary =
  'inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700 hover:border-teal-500 disabled:opacity-50';
const panel = 'min-w-0 space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6';

export function IlogbookHealthTool() {
  const workerRef = useRef<Worker | null>(null);
  const pendingRef = useRef(new Map<number, { resolve: (value: unknown) => void; reject: (error: Error) => void }>());
  const sequenceRef = useRef(0);
  const aiAbortRef = useRef<AbortController | null>(null);
  const [sheets, setSheets] = useState<SheetInfo[]>([]);
  const [codebook, setCodebook] = useState<Record<string, string[]>>({});
  const [sheet, setSheet] = useState('');
  const [fileName, setFileName] = useState('');
  const [note, setNote] = useState('');
  const [drafts, setDrafts] = useState<NoteDraft[]>([]);
  const [cursor, setCursor] = useState(0);
  const requestTimes = useRef<number[]>([]);
  const cache = useRef(new Map<string, NoteDraft>());
  const draft = drafts[cursor]?.row;
  const warnings = drafts[cursor]?.warnings ?? [];
  const active = sheets.find((item) => item.name === sheet);
  const plan = useMemo(() => planNotes(note, active, codebook), [note, active, codebook]);
  const { table, parts } = plan;
  const resetDrafts = () => {
    setDrafts([]);
    setCursor(0);
    setSearch('');
  };
  const setDraft = (row: Draft) => setDrafts((prev) => prev.map((d, i) => (i === cursor ? { ...d, row } : d)));
  const [busy, setBusy] = useState(false);
  const [runs, setRuns] = useState<string[]>([]);
  const [log, setLog] = useState<string[]>([]);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const unmatched = draft ? checkLabels(draft).rejected : [];
  const templateRequest = useRef<AbortController | null>(null);
  const [consent, setConsent] = useState(false);
  const [tab, setTab] = useState<Step>('template');
  const fileInput = useRef<HTMLInputElement>(null);
  const preferredSheet = useRef('');
  const top = useRef<HTMLDivElement>(null);
  const [loading, setLoading] = useState(true);
  const total = sheets.reduce((n, item) => n + item.entries, 0);

  function go(next: Step) {
    setTab(next);
    setError('');
    setStatus('');
    requestAnimationFrame(() => {
      top.current?.focus({ preventScroll: true });
      top.current?.scrollIntoView({ block: 'start' });
    });
  }
  const locked = loading || busy;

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

  const workerCall = useCallback(
    (message: Record<string, unknown>, transfer: Transferable[] = []) =>
      new Promise<unknown>((resolve, reject) => {
        const id = ++sequenceRef.current;
        pendingRef.current.set(id, { resolve, reject });
        workerRef.current?.postMessage({ ...message, id }, transfer);
      }),
    [],
  );
  const readRow = useCallback(
    (sheet: string, number: number) => workerCall({ type: 'preview', sheet, number }) as Promise<Draft>,
    [workerCall],
  );

  const loadFile = async (file?: File) => {
    if (!file) return false;
    const requestedSheet = tab === 'entry' ? preferredSheet.current || sheet : sheet;
    setLoading(true);
    setNote('');
    setConsent(false);
    setError('');
    setStatus('Membaca workbook di browser…');
    setSheets([]);
    setLog([]);
    setRuns([]);
    resetDrafts();
    cache.current.clear();
    setFileName(file.name);
    try {
      const buffer = await file.arrayBuffer();
      const result = (await workerCall({ type: 'load', buffer }, [buffer])) as {
        sheets: SheetInfo[];
        log: string[];
        codebook: Record<string, string[]>;
      };
      if (!result.sheets.length) throw new Error('Workbook tidak berisi sheet logbook yang dikenali.');
      setSheets(result.sheets);
      setLog(result.log);
      setCodebook(result.codebook);
      const populated = result.sheets.find((item) => item.entries);
      const preferred = result.sheets.find((item) => item.name === requestedSheet && item.entries);
      setSheet((preferred ?? populated ?? result.sheets[0]).name);
      if (populated) go('entry');
      setStatus('');
      return true;
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Workbook gagal dibaca.');
      setStatus('');
      return false;
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const controller = new AbortController();
    templateRequest.current = controller;
    setStatus('Membuka template iLogbook…');
    void fetchTemplate(controller.signal)
      .then((file) => {
        if (!controller.signal.aborted) void loadFile(file);
      })
      .catch((cause) => {
        if (!controller.signal.aborted) {
          setError(cause.message);
          setStatus('');
          setLoading(false);
        }
      });
    return () => controller.abort();
  }, []);

  const generateDraft = async () => {
    if (!active || !parts.length || plan.error || busy || (!table && !consent)) return;
    if (!table && !navigator.onLine) {
      setError('Anda offline. Sambungkan kembali lalu coba lagi.');
      return;
    }
    setBusy(true);
    setError('');
    resetDrafts();
    const controller = new AbortController();
    aiAbortRef.current = controller;
    try {
      const results = await prepareNotes(
        plan,
        active,
        codebook,
        cache.current,
        controller.signal,
        setStatus,
        (body) => requestAi('/api/ai/research', body, controller.signal),
        requestTimes.current,
      );
      setDrafts(results);
      cache.current.clear();
      go('review');
    } catch (cause) {
      setError(
        controller.signal.aborted
          ? 'Proses dibatalkan. Coba lagi untuk melanjutkan dari hasil yang sudah selesai.'
          : cause instanceof Error
            ? cause.message
            : 'Draf gagal dibuat.',
      );
      setStatus('');
    } finally {
      setBusy(false);
      aiAbortRef.current = null;
    }
  };

  const appendDraft = async () => {
    if (!draft || !active || busy) return;
    setBusy(true);
    setError('');
    try {
      const seen = new Map<string, number>();
      const skipped: string[] = [];
      const cleaned = drafts.flatMap((item, i) => {
        const { row, rejected } = checkLabels(item.row);
        const missing = active.required.filter((k) => !row[k]?.trim() || row[k].trim() === '-');
        const date = row.tanggal_pelayanan;
        const signature = JSON.stringify(row);
        const issue = missing.length
          ? 'Lengkapi ' + missing.join(', ')
          : !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
              !Number.isFinite(Date.parse(date)) ||
              new Date(date).toISOString().slice(0, 10) !== date
            ? 'Periksa tanggal pelayanan (YYYY-MM-DD)'
            : seen.has(signature)
              ? 'Isian identik dengan draf ' + seen.get(signature)
              : '';
        if (issue) {
          skipped.push(`${sheet} · Draf ${i + 1} dilewati · ${issue}`);
          return [];
        }
        seen.set(signature, i + 1);
        const warnings = [
          ...item.warnings,
          ...[...item.rejected, ...rejected].map((label) => label + ' dilewati (di luar MASTER_ICD10)'),
        ];
        return [{ row, warnings }];
      });
      if (!cleaned.length) throw Error(skipped.join(' · '));
      const { numbers } = (await workerCall({ type: 'appendMany', sheet, rows: cleaned.map((d) => d.row) })) as {
        numbers: number[];
      };
      setLog((previous) => [
        ...previous,
        ...skipped,
        ...cleaned.flatMap(({ warnings }, i) => warnings.map((warning) => `${sheet} · Baris ${numbers[i]} · ${warning}`)),
      ]);
      setSheets((current) =>
        current.map((item) =>
          item.name === sheet
            ? {
                ...item,
                entries: item.entries + numbers.length,
                missingReferrals: sheet.endsWith('_UKP')
                  ? [
                      ...item.missingReferrals,
                      ...numbers.filter((_, i) => /^-?$/.test(cleaned[i].row.status_rujukan?.trim() ?? '')),
                    ]
                  : [],
                numbers: [...item.numbers, ...numbers],
              }
            : item,
        ),
      );
      resetDrafts();
      setConsent(false);
      if (!skipped.length) setNote('');
      go('review');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Draf tidak dapat ditambahkan.');
    } finally {
      setBusy(false);
    }
  };

  const downloadWorkbook = async () => {
    setError('');
    try {
      const data = (await workerCall({ type: 'export' })) as ArrayBuffer;
      saveFile(
        new Blob([data], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
        fileName.replace(/\.xlsx?$/i, '') + '-draft.xlsx',
      );
      setStatus('Unduhan workbook dimulai.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Workbook tidak dapat diekspor.');
    }
  };

  const changeSource = () =>
    !draft || window.confirm('Mengubah sumber akan mengganti draf yang sedang ditinjau. Lanjutkan?');
  const summary = (
    <section className={panel}>
      <div className="flex items-center gap-3">
        <CheckCircle2 className="shrink-0 text-teal-700" />
        <div className="min-w-0">
          <h2 className="font-semibold text-slate-900">{total} baris di Excel</h2>
          <p className="truncate text-xs text-slate-500">{fileName}</p>
        </div>
      </div>
      <ul className="divide-y divide-slate-100">
        {sheets
          .filter((item) => item.entries)
          .map((item) => (
            <li key={item.name} className="flex justify-between gap-2 py-2 text-sm">
              <span>{item.name}</span>
              <strong>{item.entries} baris</strong>
            </li>
          ))}
      </ul>
      <div className="grid gap-2 sm:grid-cols-2">
        <button className={secondary} disabled={locked} onClick={() => go('template')}>
          <Plus size={16} />
          Tambah catatan
        </button>
        <button className={secondary} disabled={locked} onClick={() => void downloadWorkbook()}>
          <Download size={16} />
          Unduh workbook hasil
        </button>
      </div>
      <button disabled={locked} className={primary + ' w-full'} onClick={() => go('entry')}>
        Lanjut ke otomasi <ArrowRight size={16} />
      </button>
    </section>
  );

  return (
    <div ref={top} tabIndex={-1} className="mx-auto max-w-5xl scroll-mt-24 space-y-4 outline-none">
      <input
        ref={fileInput}
        id="ilogbook-excel-upload"
        aria-label="Buka Excel sendiri"
        className="hidden"
        type="file"
        accept=".xlsx,.xls"
        disabled={locked}
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = '';
          if (
            !file ||
            ((total || draft) &&
              !window.confirm('Buka file lain? Perubahan di workbook saat ini akan hilang jika belum diunduh.'))
          )
            return;
          templateRequest.current?.abort();
          void loadFile(file);
        }}
      />
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-950">iLogbook</h1>
          <p className="mt-1 text-sm text-slate-600">Siapkan Excel dan simpan draf langsung dari Beranda iLogbook.</p>
        </div>
        {tab === 'template' && (
          <button disabled={locked} onClick={() => fileInput.current?.click()} className={secondary + ' lg:hidden'}>
            <Upload size={16} />
            Buka Excel
          </button>
        )}
        {total > 0 && (draft || tab === 'entry') && (
          <button disabled={locked} onClick={() => void downloadWorkbook()} className={secondary}>
            <Download size={16} />
            Excel · {total} baris
          </button>
        )}
      </header>
      <nav className="grid grid-cols-3 gap-1 rounded-2xl bg-slate-100 p-1" aria-label="Alur iLogbook">
        {steps.map(([key, label], i) => {
          const current = tab === key;
          return (
            <button
              key={key}
              disabled={locked || (key === 'review' && !draft && !total) || (key === 'entry' && !!draft)}
              onClick={() => go(key)}
              aria-current={current ? 'step' : undefined}
              className={`flex items-center justify-center gap-1.5 rounded-xl py-3 text-xs font-semibold sm:gap-3 sm:text-sm ${current ? 'bg-white text-teal-800 shadow-sm' : 'text-slate-600 disabled:opacity-50'}`}
            >
              <span
                className={`grid size-5 place-items-center rounded-full text-xs sm:size-6 ${current ? 'bg-teal-700 text-white' : 'bg-slate-200'}`}
              >
                {i + 1}
              </span>
              {label}
            </button>
          );
        })}
      </nav>
      {status && (
        <p role="status" className="flex items-center gap-2 text-sm text-teal-800">
          {(busy || loading) && <LoaderCircle size={16} className="animate-spin" />}
          {status}
        </p>
      )}

      {(log.length > 0 || runs.length > 0) && (
        <button
          className={secondary}
          onClick={() =>
            saveFile(new Blob([[...log, ...runs].join('\n')], { type: 'text/plain;charset=utf-8' }), 'Log-iLogbook.txt')
          }
        >
          <Download size={16} /> Unduh log iLogbook
        </button>
      )}
      {log.length > 0 && (
        <details className="rounded-xl bg-amber-50 p-3 text-sm text-amber-950">
          <summary className="cursor-pointer font-semibold">Log Excel · {log.length} catatan</summary>
          <div className="mt-2 max-h-52 overflow-auto whitespace-pre-wrap break-words">{log.join('\n')}</div>
        </details>
      )}
      {tab === 'template' && (
        <div className="grid items-start gap-4 lg:grid-cols-[1fr_18rem]">
          {active && (
            <section className={panel}>
              <label className="block text-sm font-semibold text-slate-800">
                Jenis logbook
                <select
                  className="mt-2 block w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm"
                  value={sheet}
                  disabled={locked}
                  onChange={(event) => {
                    if (!changeSource()) return;
                    setSheet(event.target.value);
                    setConsent(false);
                    cache.current.clear();
                    resetDrafts();
                    setError('');
                  }}
                >
                  {sheets.map((item) => (
                    <option key={item.name} value={item.name}>
                      {item.name} · {sheetNames[item.name]}
                    </option>
                  ))}
                </select>
              </label>
              <div>
                <label htmlFor="ilog-note" className="text-sm font-semibold text-slate-800">
                  Catatan pasien atau kegiatan
                </label>
                <p className="mt-1 text-xs leading-5 text-slate-500">
                  Pisahkan pasien atau kegiatan dengan baris <code>---</code> atau judul <strong>Pasien 1</strong>,{' '}
                  <strong>Pasien 2</strong> dan seterusnya. Gunakan satu jenis logbook per proses.
                </p>
                <textarea
                  id="ilog-note"
                  disabled={busy}
                  value={note}
                  onChange={(event) => {
                    if (!changeSource()) return;
                    if (!event.target.value.trim()) cache.current.clear();
                    setNote(event.target.value);
                    resetDrafts();
                    setConsent(false);
                    setError('');
                  }}
                  rows={6}
                  placeholder={'Pasien 1\nTempel catatan SOAP di sini…\n---\nPasien 2\nTempel catatan berikutnya…'}
                  className="mt-3 block w-full resize-y lg:min-h-52 rounded-xl border border-slate-300 px-3 py-3 text-sm leading-6 outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
                />
              </div>
              {draft ? (
                <button className={primary} onClick={() => go('review')}>
                  Lanjut tinjau draf <ArrowRight size={16} />
                </button>
              ) : (
                <>
                  {parts.length > 0 && (
                    <details className="rounded-xl bg-teal-50 p-3 text-sm text-teal-950">
                      <summary className="cursor-pointer font-semibold">
                        {parts.length} {table ? 'baris tabel' : 'catatan'} ·{' '}
                        {table
                          ? 'Lokal, tanpa Gemini'
                          : 'maks. ' +
                            parts.length +
                            ' permintaan · sekitar ' +
                            parts.reduce((sum, p) => sum + p.tokens, 0).toLocaleString('id-ID') +
                            ' token input'}
                      </summary>
                      <p className="mt-2 text-xs leading-5">
                        {table
                          ? 'Setiap baris akan menjadi satu draf Excel.'
                          : 'Periksa pemisahan sebelum mengirim. Satu permintaan untuk tiap catatan. Perkiraan mencakup instruksi dan kolom template. Jumlah aktual dapat berbeda.'}
                      </p>
                      <div className="mt-2 max-h-64 space-y-2 overflow-auto">
                        {parts.map((p, i) => (
                          <div key={i} className="rounded-lg bg-white p-3 text-xs">
                            <strong>
                              {i + 1} / {parts.length}
                              {!table && ' · ~' + p.tokens + ' token'}
                            </strong>
                            <p className="mt-1 whitespace-pre-wrap break-words">{p.source}</p>
                          </div>
                        ))}
                      </div>
                    </details>
                  )}
                  {plan.error && (
                    <p role="alert" className="text-sm text-rose-800">
                      {plan.error}
                    </p>
                  )}
                  {!note.trim() ? (
                    <p className="text-xs text-slate-500">
                      Tabel diproses di perangkat. Catatan bebas bisa diisi dengan Gemini atas persetujuanmu.
                    </p>
                  ) : table ? (
                    <p className="text-sm text-teal-800">Tabel diproses langsung di browser.</p>
                  ) : (
                    <label className="flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-xs leading-5 text-amber-900">
                      <input
                        type="checkbox"
                        disabled={busy || !!plan.error}
                        checked={consent}
                        onChange={(event) => setConsent(event.target.checked)}
                        className="mt-1"
                      />
                      <span>
                        Saya sudah memeriksa pemisahan dan menghapus identitas pasien. Saya setuju mengirim {parts.length}{' '}
                        catatan secara terpisah ke Gemini melalui server.
                      </span>
                    </label>
                  )}
                  <button
                    type="button"
                    disabled={busy || !!plan.error || (!table && !consent) || !parts.length}
                    onClick={() => void generateDraft()}
                    className={primary + ' w-full'}
                  >
                    {busy ? <LoaderCircle size={16} className="animate-spin" /> : <Sparkles size={16} />}{' '}
                    {busy
                      ? 'Menyiapkan draf…'
                      : !note.trim()
                        ? 'Buat draf'
                        : table
                          ? 'Isi dari tabel'
                          : 'Buat ' + parts.length + ' draf dengan Gemini'}
                  </button>
                  {busy && (
                    <button
                      type="button"
                      onClick={() => aiAbortRef.current?.abort()}
                      className="ml-3 text-xs font-semibold text-teal-700 underline"
                    >
                      Batalkan
                    </button>
                  )}
                </>
              )}
            </section>
          )}
          <aside className={panel}>
            <h2 className="flex items-center gap-2 font-semibold">
              <FileSpreadsheet className="text-teal-700" size={19} />
              File Excel
            </h2>
            <p className="break-words text-xs leading-5 text-slate-600">
              {active ? fileName : 'Buka template atau pilih workbook sendiri.'}
            </p>
            {active && (
              <p className="text-xs text-teal-800">
                {total ? `${total} baris tersimpan di tab ini` : 'Template siap dipakai'}
              </p>
            )}
            <div className="grid gap-2">
              {total > 0 && (
                <button className={secondary} disabled={locked} onClick={() => go('review')}>
                  Tinjau workbook
                </button>
              )}
              <button type="button" className={secondary} disabled={locked} onClick={() => fileInput.current?.click()}>
                <Upload size={16} />
                Buka Excel sendiri
              </button>
              <button
                className="flex items-center justify-center gap-2 py-2 text-sm font-semibold text-teal-800"
                onClick={async () => {
                  setError('');
                  try {
                    const file = await fetchTemplate();
                    saveFile(file, file.name);
                  } catch (cause) {
                    setError(cause instanceof Error ? cause.message : 'Unduhan gagal.');
                  }
                }}
              >
                <Download size={16} />
                Unduh template iLogbook
              </button>
            </div>
            <p className="text-xs leading-5 text-slate-500">
              Excel sudah terisi? Buka file untuk langsung memilih baris yang akan disimpan sebagai draf.
            </p>
          </aside>
        </div>
      )}

      {tab === 'review' &&
        (draft && active ? (
          <section className={panel}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-semibold text-slate-900">Periksa draf · {sheet}</h2>
              <BackButton disabled={busy} onClick={() => go('template')}>
                Kembali ke catatan
              </BackButton>
            </div>
            {drafts.length > 1 && (
              <div className="flex flex-wrap items-center gap-2 rounded-xl bg-teal-50 p-3 text-sm">
                <button
                  className={secondary}
                  disabled={busy || cursor === 0}
                  onClick={() => {
                    setCursor(cursor - 1);
                    setSearch('');
                    setError('');
                  }}
                >
                  Sebelumnya
                </button>
                <select
                  aria-label="Pilih draf"
                  className="min-w-0 flex-1 rounded-lg border bg-white p-2"
                  disabled={busy}
                  value={cursor}
                  onChange={(e) => {
                    setCursor(+e.target.value);
                    setSearch('');
                    setError('');
                  }}
                >
                  {drafts.map((d, i) => (
                    <option key={i} value={i}>
                      Draf {i + 1} dari {drafts.length}{' '}
                      {d.rejected.length ||
                      checkLabels(d.row).rejected.length ||
                      d.warnings.length ||
                      active.required.some((k) => !d.row[k]?.trim())
                        ? '· Periksa'
                        : ''}
                    </option>
                  ))}
                </select>
                <button
                  className={secondary}
                  disabled={busy || cursor === drafts.length - 1}
                  onClick={() => {
                    setCursor(cursor + 1);
                    setSearch('');
                    setError('');
                  }}
                >
                  Berikutnya
                </button>
              </div>
            )}
            <details className="rounded-xl bg-slate-50 p-3 text-sm">
              <summary className="cursor-pointer font-semibold">Lihat catatan asli</summary>
              <p className="mt-2 max-h-60 overflow-auto whitespace-pre-wrap break-words">{drafts[cursor].source}</p>
            </details>
            {warnings.map((message) => (
              <p key={message} className="text-sm text-amber-800">
                {message}
              </p>
            ))}
            {drafts[cursor].rejected.length > 0 && (
              <div role="alert" className="space-y-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
                <strong>Label di luar MASTER_ICD10 tidak dimasukkan</strong>
                {drafts[cursor].rejected.map((label, i) => (
                  <p key={i}>{label}</p>
                ))}
              </div>
            )}
            {diagnoses.length > 0 && 'diagnosis' in draft && (
              <details className="rounded-lg bg-white p-3 text-sm">
                <summary className="cursor-pointer font-semibold text-teal-800">Cari label di MASTER_ICD10</summary>
                <input
                  type="search"
                  value={search}
                  placeholder="Ketik minimal 3 karakter"
                  onChange={(event) => setSearch(event.target.value)}
                  className="my-2 w-full rounded-lg border p-2"
                />
                {search.trim().length >= 3 &&
                  diagnoses
                    .filter((label) => label.toLowerCase().includes(search.trim().toLowerCase()))
                    .slice(0, 10)
                    .map((label) => (
                      <p key={label} className="py-1 select-all">
                        {label}
                        {diagnosisFields
                          .filter((field) => field in draft)
                          .map((field) => (
                            <button
                              key={field}
                              type="button"
                              className="ml-2 rounded border px-2 py-1 text-teal-800"
                              onClick={() =>
                                setDraft({ ...draft, [field]: [draft[field], label].filter(Boolean).join(' ; ') })
                              }
                            >
                              + {field.replace('_', ' ')}
                            </button>
                          ))}
                      </p>
                    ))}
                <p className="text-xs">
                  Klik untuk menambahkan label ke kolom tujuan. Pisahkan beberapa label dengan titik koma.
                </p>
              </details>
            )}
            {unmatched.length > 0 && (
              <p role="alert" className="text-sm text-amber-800">
                Label di luar MASTER_ICD10 otomatis dilewati. {unmatched.join(' · ')}
              </p>
            )}
            <div className="grid gap-3 sm:grid-cols-2">
              {active.headers.map((header) => (
                <label key={header} className="block min-w-0">
                  <span className="mb-1 block text-xs font-medium text-slate-600">
                    {header.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase())}
                    {active.required.includes(header) ? ' · wajib' : ''}
                  </span>
                  {codebook[header]?.length ? (
                    <select
                      value={draft[header] ?? ''}
                      onChange={(event) => setDraft({ ...draft, [header]: event.target.value })}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    >
                      <option value="">Pilih…</option>
                      {codebook[header].map((option) => (
                        <option key={option} value={option}>
                          {option}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <textarea
                      rows={header.length > 14 || (draft[header]?.length ?? 0) > 70 ? 3 : 1}
                      value={draft[header] ?? ''}
                      onChange={(event) => setDraft({ ...draft, [header]: event.target.value })}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    />
                  )}
                </label>
              ))}
            </div>
            <button disabled={busy} onClick={() => void appendDraft()} className={primary + ' w-full'}>
              {busy
                ? 'Menyimpan…'
                : drafts.length > 1
                  ? 'Tambahkan ' + drafts.length + ' draf ke Excel'
                  : 'Tambahkan draf ke Excel'}
              <ArrowRight size={16} />
            </button>
          </section>
        ) : (
          summary
        ))}
      {tab === 'entry' && !loading && (
        <section className={panel}>
          <IlogbookEntryPanel
            sheets={sheets}
            initial={sheet}
            read={readRow}
            onReport={(report) => setRuns((prev) => [...prev, report])}
            openFile={(name) => {
              preferredSheet.current = name;
              fileInput.current?.click();
            }}
            addNote={(name) => {
              setSheet(name);
              go('template');
            }}
          />
        </section>
      )}

      {error && (
        <p
          role="alert"
          className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800"
        >
          <AlertTriangle size={15} />
          {error}
        </p>
      )}
    </div>
  );
}
