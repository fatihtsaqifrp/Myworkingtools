import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { ExternalLink, FileUp, LoaderCircle, Search, Sparkles } from 'lucide-react';
import { requestAi } from '../../../utils/ai-request';

type Match = { userText: string; sourceSnippet: string; similarity: number };
type Source = { id: string; title: string; url: string; matchPercentage: number; matchedSentences: Match[]; local?: boolean };
type Result = { overallScore: number; sources: Source[]; checkedAt: string; coverage?: string; localScore?: number };
type WorkerResult = { id: number; score: number; matches: Match[] };

const STORE_KEY = 'office.docs.similarity.latest';
const emptyResult: Result = { overallScore: 0, sources: [], checkedAt: '' };

function scoreColor(score: number) {
  return score < 15 ? 'text-emerald-700 bg-emerald-50' : score <= 30 ? 'text-amber-700 bg-amber-50' : 'text-rose-700 bg-rose-50';
}

function clearMarks(root: HTMLElement) {
  root.querySelectorAll('mark[data-similarity-ref]').forEach((mark) => mark.replaceWith(...Array.from(mark.childNodes)));
}

function addSentenceHighlights(root: HTMLElement, sources: Source[]) {
  clearMarks(root);
  const matches = sources.flatMap((source) => source.matchedSentences.map((match) => ({ sourceId: source.id, text: match.userText })))
    .sort((a, b) => b.text.length - a.text.length);
  for (const match of matches) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const nodes: Text[] = [];
    let current: Node | null;
    while ((current = walker.nextNode())) if (current.textContent?.trim()) nodes.push(current as Text);
    const found = nodes.find((node) => (node.textContent ?? '').toLocaleLowerCase().includes(match.text.toLocaleLowerCase()));
    if (!found) continue;
    const index = (found.textContent ?? '').toLocaleLowerCase().indexOf(match.text.toLocaleLowerCase());
    const range = document.createRange();
    range.setStart(found, index); range.setEnd(found, index + match.text.length);
    const mark = document.createElement('mark');
    mark.dataset.similarityRef = match.sourceId;
    mark.className = 'cursor-pointer rounded-sm bg-amber-200 px-0.5 text-inherit underline decoration-amber-600 decoration-2 underline-offset-2';
    try { range.surroundContents(mark); } catch { /* leave complex formatted ranges readable */ }
  }
}

export function SimilarityChecker({ text, editorRef, onReplace }: { text: string; editorRef: RefObject<HTMLDivElement | null>; onReplace: (before: string, after: string) => void }) {
  const [mode, setMode] = useState<'manual' | 'auto'>(() => localStorage.getItem('office.docs.similarity.mode') === 'auto' ? 'auto' : 'manual');
  const [reference, setReference] = useState('');
  const [result, setResult] = useState<Result>(() => {
    try { return JSON.parse(localStorage.getItem(STORE_KEY) ?? 'null') ?? emptyResult; } catch { return emptyResult; }
  });
  const [localScore, setLocalScore] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [aiConsent, setAiConsent] = useState(false);
  const [selected, setSelected] = useState('');
  const [paraphrasing, setParaphrasing] = useState('');
  const [paraphrase, setParaphrase] = useState<{ before: string; after: string } | null>(null);
  const workerRef = useRef<Worker | null>(null);
  const requestRef = useRef<AbortController | null>(null);
  const runId = useRef(0);
  const lastAutoWeb = useRef(0);

  useEffect(() => {
    const worker = new Worker(new URL('../../../workers/similarity.worker.ts', import.meta.url), { type: 'module' });
    workerRef.current = worker;
    worker.onmessage = (event: MessageEvent<WorkerResult>) => {
      if (event.data.id !== runId.current) return;
      setLocalScore(event.data.score);
      const local: Source | null = reference.trim() ? { id: 'local', title: 'Dokumen pembanding lokal', url: '', matchPercentage: event.data.score, matchedSentences: event.data.matches, local: true } : null;
      setResult((previous) => {
        const sources = previous.sources.filter((source) => !source.local);
        if (local) sources.unshift(local);
        return { ...previous, localScore: event.data.score, sources };
      });
    };
    return () => { worker.terminate(); workerRef.current = null; };
  }, [reference]);

  useEffect(() => {
    if (!reference.trim() || !text.trim()) {
      setLocalScore(0);
      setResult((previous) => ({ ...previous, localScore: 0, sources: previous.sources.filter((source) => !source.local) }));
      return;
    }
    const timer = window.setTimeout(() => {
      runId.current += 1;
      workerRef.current?.postMessage({ id: runId.current, type: 'compare', text, reference });
    }, 180);
    return () => window.clearTimeout(timer);
  }, [text, reference]);
  useEffect(() => { setAiConsent(false); }, [text]);

  useEffect(() => {
    if (!result.sources.length || !editorRef.current) return;
    const timer = window.setTimeout(() => { if (editorRef.current) addSentenceHighlights(editorRef.current, result.sources); }, 0);
    return () => window.clearTimeout(timer);
  }, [result.sources, text, editorRef]);

  useEffect(() => {
    if (!selected) return;
    document.getElementById(`similarity-${selected}`)?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [selected]);

  useEffect(() => {
    const root = editorRef.current;
    if (!root) return;
    const handleClick = (event: MouseEvent) => {
      const mark = (event.target as HTMLElement).closest<HTMLElement>('mark[data-similarity-ref]');
      if (mark) setSelected(mark.dataset.similarityRef ?? '');
    };
    root.addEventListener('click', handleClick);
    return () => root.removeEventListener('click', handleClick);
  }, [editorRef]);

  useEffect(() => {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(result)); } catch { /* keep current session result */ }
  }, [result]);

  const runWebCheck = useCallback(async (content = text) => {
    if (!aiConsent) { setError('Setujui pengiriman teks ke Gemini terlebih dahulu.'); return; }
    if (!content.trim()) { setError('Tulis beberapa kalimat di dokumen terlebih dahulu.'); return; }
    requestRef.current?.abort();
    const controller = new AbortController();
    requestRef.current = controller;
    setBusy(true); setError(''); setSelected(''); setParaphrase(null);
    try {
      const raw = await requestAi('/api/ai/similarity', { action: 'check', text: content }, controller.signal);
      const parsed = JSON.parse(raw) as Result;
      if (!Array.isArray(parsed.sources)) throw new Error('Format hasil pemeriksaan tidak dikenali.');
      setResult((previous) => ({ ...parsed, localScore: previous.localScore, sources: [...previous.sources.filter((source) => source.local), ...parsed.sources] }));
    } catch (cause) {
      if (!(cause instanceof DOMException && cause.name === 'AbortError')) setError(cause instanceof Error ? cause.message : 'Pemeriksaan kemiripan gagal.');
    } finally { if (requestRef.current === controller) { requestRef.current = null; setBusy(false); } }
  }, [text, aiConsent]);

  useEffect(() => {
    if (mode !== 'auto' || !aiConsent || text.trim().length < 120) return;
    const wait = Math.max(0, 20_000 - (Date.now() - lastAutoWeb.current));
    const timer = window.setTimeout(() => {
      lastAutoWeb.current = Date.now();
      void runWebCheck(text);
    }, Math.max(1_800, wait));
    return () => window.clearTimeout(timer);
  }, [mode, text, aiConsent, runWebCheck]);

  const selectedSource = result.sources.find((source) => source.id === selected);
  const selectedMatch = selectedSource?.matchedSentences.find((match) => selectedSource.local || match);

  const paraphraseSentence = async (match: Match) => {
    if (!aiConsent) { setError('Setujui pengiriman teks ke Gemini terlebih dahulu.'); return; }
    setParaphrasing(match.userText); setError(''); setParaphrase(null);
    const controller = new AbortController(); requestRef.current?.abort(); requestRef.current = controller;
    try {
      const after = await requestAi('/api/ai/similarity', { action: 'paraphrase', sentence: match.userText }, controller.signal);
      setParaphrase({ before: match.userText, after: after.trim() });
    } catch (cause) { if (!(cause instanceof DOMException && cause.name === 'AbortError')) setError(cause instanceof Error ? cause.message : 'Parafrase gagal.'); }
    finally { if (requestRef.current === controller) requestRef.current = null; setParaphrasing(''); }
  };

  const importReference = async (file?: File) => {
    if (!file) return;
    if (file.size > 2_000_000) { setError('File pembanding maksimal 2 MB.'); return; }
    try { setReference((await file.text()).slice(0, 200_000)); setError(''); }
    catch { setError('File teks tidak dapat dibaca.'); }
  };

  return <aside className="space-y-4 rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
    <div className="flex items-start justify-between gap-3"><div><h2 className="flex items-center gap-2 text-base font-semibold text-gray-900"><Search size={17} className="text-blue-600"/> Pemeriksa kemiripan</h2><p className="mt-1 text-xs leading-5 text-gray-500">Diff lokal berjalan di perangkat. Pencarian web opsional memakai Gemini Google Search.</p></div>
      <span className={`shrink-0 rounded-full px-2.5 py-1 text-sm font-bold ${scoreColor(result.overallScore)}`}>{result.overallScore}%</span>
    </div>
    <label className="flex items-start gap-2 rounded-lg bg-amber-50 p-3 text-[11px] leading-5 text-amber-900"><input type="checkbox" checked={aiConsent} onChange={(event) => setAiConsent(event.target.checked)} className="mt-0.5"/><span>Saya setuju mengirim teks dokumen yang sedang dibuka ke Gemini untuk pencarian kemiripan dan parafrase. Persetujuan direset jika teks berubah.</span></label>
    <div className="flex rounded-lg bg-slate-100 p-1 text-xs"><button type="button" onClick={() => { setMode('manual'); localStorage.setItem('office.docs.similarity.mode', 'manual'); }} className={`flex-1 rounded-md px-3 py-2 font-medium ${mode === 'manual' ? 'bg-white text-blue-700 shadow-sm' : 'text-gray-600'}`}>Manual</button><button type="button" onClick={() => { setMode('auto'); localStorage.setItem('office.docs.similarity.mode', 'auto'); }} className={`flex-1 rounded-md px-3 py-2 font-medium ${mode === 'auto' ? 'bg-white text-blue-700 shadow-sm' : 'text-gray-600'}`}>Otomatis</button></div>
    <button type="button" disabled={busy || !aiConsent || text.trim().length < 20} onClick={() => void runWebCheck()} className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-3 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50">{busy ? <><LoaderCircle size={16} className="animate-spin"/> Mencari sumber…</> : <><Search size={16}/> Cek sumber web</>}</button>
    {mode === 'auto' && <p className="text-[11px] leading-4 text-gray-500">Pencarian web otomatis dijeda 20 detik antar pemeriksaan. Skor lokal diperbarui saat teks berubah.</p>}
    <section className="space-y-2 border-t border-gray-100 pt-3"><div className="flex items-center justify-between gap-2"><h3 className="text-sm font-semibold text-gray-800">Pembanding lokal</h3><label className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-gray-200 px-2 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50"><FileUp size={13}/> Buka .txt<input className="sr-only" type="file" accept=".txt,.md,.csv,text/plain,text/markdown" onChange={(event) => { void importReference(event.target.files?.[0]); event.currentTarget.value = ''; }}/></label></div>
      <textarea value={reference} onChange={(event) => setReference(event.target.value)} rows={4} placeholder="Tempel teks pembanding di sini. Diproses lokal di browser." className="w-full resize-y rounded-lg border border-gray-200 bg-white p-2.5 text-xs leading-5 text-gray-800 outline-none placeholder:text-gray-400 focus:border-blue-400"/>
      {reference && <div className="flex items-center justify-between text-xs text-gray-500"><span>Skor lokal: <b className="text-gray-800">{localScore}%</b></span><button type="button" onClick={() => setReference('')} className="text-blue-700 hover:underline">Hapus pembanding</button></div>}
    </section>
    {error && <p role="alert" className="rounded-lg bg-rose-50 p-2.5 text-xs leading-5 text-rose-700">{error}</p>}
    {result.coverage === 'no_pages_scraped' && <p className="rounded-lg bg-amber-50 p-2.5 text-xs leading-5 text-amber-800">Tidak ada halaman yang berhasil dibaca. Hasil kosong bukan berarti dokumen bebas kemiripan.</p>}
    {result.sources.filter((source) => !source.local).length === 0 && !reference && !error && <p className="rounded-lg bg-slate-50 p-3 text-xs leading-5 text-gray-600">Belum ada hasil web. Pilih Cek sumber web untuk memeriksa kutipan terhadap halaman publik yang ditemukan.</p>}
    {(result.sources.length > 0) && <div className="max-h-[52vh] space-y-2 overflow-y-auto pr-1">
      <h3 className="sticky top-0 bg-white py-1 text-xs font-semibold uppercase tracking-wide text-gray-500">Sumber & kecocokan</h3>
      {result.sources.map((source) => <article key={source.id} id={`similarity-${source.id}`} className={`rounded-lg border p-3 ${selected === source.id ? 'border-blue-300 bg-blue-50/50' : 'border-gray-200 bg-white'}`}>
        <div className="flex items-start justify-between gap-2"><div className="min-w-0"><p className="text-xs font-semibold text-gray-900">{source.title}</p>{source.local ? <p className="mt-1 text-[11px] text-gray-500">Hanya tersimpan dan dihitung di perangkat ini</p> : <a href={source.url} target="_blank" rel="noreferrer" className="mt-1 inline-flex max-w-full items-center gap-1 truncate text-[11px] text-blue-700 hover:underline"><span className="truncate">{source.url}</span><ExternalLink size={11}/></a>}</div><span className={`shrink-0 rounded px-2 py-1 text-xs font-semibold ${scoreColor(source.matchPercentage)}`}>{source.matchPercentage}%</span></div>
        {source.matchedSentences.slice(0, 3).map((match, index) => <div key={`${source.id}-${index}`} className="mt-2 border-t border-gray-100 pt-2 text-[11px] leading-4"><p className="font-medium text-gray-700">Teks dokumen</p><p className="mt-0.5 text-gray-600">{match.userText}</p><p className="mt-2 font-medium text-gray-700">Cuplikan sumber · {Math.round(match.similarity * 100)}%</p><p className="mt-0.5 text-gray-600">{match.sourceSnippet || 'Tidak ada kecocokan kalimat yang cukup kuat.'}</p>{!source.local && <button type="button" disabled={Boolean(paraphrasing) || !aiConsent} onClick={() => void paraphraseSentence(match)} className="mt-2 inline-flex items-center gap-1 rounded-md border border-blue-200 px-2 py-1.5 font-medium text-blue-700 hover:bg-blue-50 disabled:opacity-50">{paraphrasing === match.userText ? <LoaderCircle size={12} className="animate-spin"/> : <Sparkles size={12}/>} Parafrase AI</button>}</div>)}
      </article>)}
    </div>}
    {selectedMatch && <div className="rounded-lg border border-blue-200 bg-blue-50 p-3 text-xs"><p className="font-semibold text-gray-800">Kalimat yang dipilih</p><p className="mt-1 leading-5 text-gray-600">{selectedMatch.userText}</p></div>}
    {paraphrase && <div className="space-y-2 rounded-lg border border-violet-200 bg-violet-50 p-3 text-xs"><p className="font-semibold text-gray-800">Usulan parafrase</p><p className="leading-5 text-gray-700">{paraphrase.after}</p><p className="text-[11px] leading-4 text-gray-500">Tetap cantumkan sumber jika gagasan berasal dari sumber tersebut.</p><button type="button" onClick={() => { onReplace(paraphrase.before, paraphrase.after); setParaphrase(null); }} className="rounded-md bg-violet-600 px-3 py-1.5 font-semibold text-white hover:bg-violet-700">Ganti kalimat di dokumen</button></div>}
    {result.checkedAt && <p className="text-[10px] text-gray-400">Terakhir diperiksa {new Date(result.checkedAt).toLocaleString('id-ID')}. Skor web dihitung dari teks yang berhasil diambil dan dapat melewatkan sumber yang tidak terindeks/terbaca.</p>}
  </aside>;
}
