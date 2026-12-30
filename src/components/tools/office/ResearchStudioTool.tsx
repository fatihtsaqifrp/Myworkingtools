import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, BookOpen, Bot, Check, Clipboard, FileText, LoaderCircle, Plus, Send, Sparkles, Trash2, Upload, UserRound, X } from 'lucide-react';
import * as pdfjs from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import PptxGenJS from 'pptxgenjs';
import mermaid from 'mermaid';
import { requestAi } from '../../../utils/ai-request';
import { MarkdownResponse } from '../../common/MarkdownResponse';
import { useLanguage } from '../../../i18n/LanguageContext';
import { useToolFileHandoff } from '../../common/ToolFileHandoff';

pdfjs.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
type Tab = 'chat' | 'summary' | 'flashcards' | 'mindmap' | 'slides' | 'paraphrase';
type PageText = { file: string; page: number; text: string };
// Remember only explicit choices within this tab. OCR handoffs select their own source.
let lastSelection: Set<string> | undefined;

type StudioDoc = { id: string; name: string; pages: PageText[] };
const TABS: { id: Tab; label: string; title: string }[] = [
  { id: 'chat', label: 'Chat', title: 'Tanya sumber pilihanmu' }, { id: 'summary', label: 'Rangkuman', title: 'Rangkuman otomatis' },
  { id: 'flashcards', label: 'Flashcards', title: 'Flashcards interaktif' }, { id: 'mindmap', label: 'Mindmap', title: 'Mindmap visual' },
  { id: 'slides', label: 'Draft PPT', title: 'Generator draft PPT' }, { id: 'paraphrase', label: 'Parafrase', title: 'Parafrase dokumen' },
];
function friendlyError(error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  if (message.includes('429') || message.includes('RESOURCE_EXHAUSTED')) return 'Batas permintaan AI tercapai. Tunggu sebentar lalu coba lagi.';
  if (message.includes('403')) return 'Server tidak memiliki akses ke Gemini. Admin perlu memeriksa konfigurasi environment.';
  if (message.includes('400')) return 'Permintaan ditolak. Pilih lebih sedikit sumber atau sederhanakan pertanyaan.';
  if (message.includes('404')) return 'Model Gemini yang dikonfigurasi tidak tersedia di server.';
  if (message.includes('API_KEY_INVALID') || message.includes('API key not valid')) return 'Gemini belum siap. Admin perlu memeriksa GEMINI_API_KEY pada environment server.';
  if (message.includes('AbortError')) return 'Proses dibatalkan.';
  return message;
}
function rankChunks(pages: PageText[], query: string, limit: number) {
  const words = [...new Set(query.toLocaleLowerCase().match(/[\p{L}\p{N}]{3,}/gu) ?? [])];
  return pages.map((page) => ({ ...page, score: words.reduce((total, word) => total + (page.text.toLocaleLowerCase().split(word).length - 1), 0) }))
    .sort((a, b) => b.score - a.score).slice(0, limit).map(({ score: _score, ...page }) => page);
}
function parseSlideDraft(raw: string): { title: string; body: string }[] | null {
  try {
    const json = raw.match(/\[[\s\S]*\]/)?.[0];
    if (!json) return null;
    const slides = JSON.parse(json) as { title?: unknown; body?: unknown }[];
    return slides.length && slides.every((slide) => typeof slide.title === 'string' && typeof slide.body === 'string')
      ? slides.map((slide) => ({ title: slide.title as string, body: slide.body as string }))
      : null;
  } catch { return null; }
}
function saveBlob(blob: Blob, name: string) { const url = URL.createObjectURL(blob); const anchor = document.createElement('a'); anchor.href = url; anchor.download = name; anchor.click(); window.setTimeout(() => URL.revokeObjectURL(url), 30_000); }
function openNotebookDb() { return new Promise<IDBDatabase>((resolve, reject) => { const request = indexedDB.open('fwt-research-studio', 1); request.onupgradeneeded = () => request.result.createObjectStore('notebooks'); request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error); }); }
async function loadNotebook() { const db = await openNotebookDb(); return new Promise<StudioDoc[]>((resolve, reject) => { const request = db.transaction('notebooks', 'readonly').objectStore('notebooks').get('current'); request.onsuccess = () => resolve(Array.isArray(request.result) ? request.result as StudioDoc[] : []); request.onerror = () => reject(request.error); }); }
async function saveNotebook(docs: StudioDoc[]) { const db = await openNotebookDb(); return new Promise<void>((resolve, reject) => { const transaction = db.transaction('notebooks', 'readwrite'); transaction.objectStore('notebooks').put(docs, 'current'); transaction.oncomplete = () => resolve(); transaction.onerror = () => reject(transaction.error); }); }

async function readTextSource(file: File): Promise<StudioDoc | null> {
  const text = (await file.text()).trim();
  if (!text) return null;
  return { id: `${file.name}-${file.lastModified}-${file.size}`, name: file.name, pages: [{ file: file.name, page: 1, text: text.slice(0, 250_000) }] };
}

export function ResearchStudioTool() {
  const { language } = useLanguage();
  const takeHandoff = useToolFileHandoff()?.take;
  const [tab, setTab] = useState<Tab>('chat');
  const [docs, setDocs] = useState<StudioDoc[]>([]);
  const [notebookReady, setNotebookReady] = useState(false);
  const [selectedDocIds, setSelectedDocIds] = useState<string[]>([]);
  const [noteTitle, setNoteTitle] = useState('Catatan saya');
  const [noteText, setNoteText] = useState('');
  const [showNoteEditor, setShowNoteEditor] = useState(false);
  const [busy, setBusy] = useState(false);
  const [approvedSources, setApprovedSources] = useState<{ ids: string[]; docs: StudioDoc[] } | null>(null);
  const consentToSend = approvedSources?.ids === selectedDocIds && approvedSources.docs === docs;
  const [progress, setProgress] = useState('');
  const [error, setError] = useState('');
  const [result, setResult] = useState('');
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');
  const [chatHistory, setChatHistory] = useState<{ question: string; answer: string; sources: PageText[] }[]>([]);
  const [pendingQuestion, setPendingQuestion] = useState('');
  const [cards, setCards] = useState<{ front: string; back: string }[]>([]);
  const [cardIndex, setCardIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [slideTitle, setSlideTitle] = useState('Ringkasan penelitian');
  const [copied, setCopied] = useState(false);
  const controller = useRef<AbortController | null>(null);
  const cancelled = useRef(false);
  const pdfTask = useRef<pdfjs.PDFDocumentLoadingTask | null>(null);
  const chatViewport = useRef<HTMLDivElement | null>(null);
  const [mindmapSvg, setMindmapSvg] = useState('');
  useEffect(() => {
    let active = true;
    localStorage.removeItem('fwt_gemini_studio_api_key');
    void loadNotebook().catch(() => null).then(async (saved) => {
      if (!active) return;
      const pending = takeHandoff?.('ai-research-studio');
      const source = pending ? await readTextSource(pending) : null;
      if (!active) return;
      const existing = saved ?? [];
      setDocs(source ? [...existing.filter((doc) => doc.id !== source.id), source] : existing);
      const restored = existing.filter(doc => !lastSelection || lastSelection.has(doc.id));
      setSelectedDocIds(source ? [source.id] : restored.map(doc => doc.id));
      if (saved) setNotebookReady(true);
      else setError('Notebook lokal belum bisa dibaca. Sumber sesi ini tidak disimpan.');
    }).catch(() => {
      if (!active) return;
      takeHandoff?.('ai-research-studio');
      setError('Notebook lokal belum bisa dibaca. Coba muat ulang halaman.');
    });
    return () => { active = false; };
  }, [takeHandoff]);
  useEffect(() => { if (notebookReady) void saveNotebook(docs).catch(() => setError('Sumber gagal disimpan ke penyimpanan lokal perangkat.')); }, [docs, notebookReady]);
  useEffect(() => { if (tab === 'chat' && chatViewport.current) chatViewport.current.scrollTo({ top: chatViewport.current.scrollHeight, behavior: 'smooth' }); }, [tab, chatHistory, pendingQuestion]);
  useEffect(() => {
    if (!consentToSend) setApprovedSources(null);
  }, [consentToSend]);
  const pages = useMemo(() => docs.filter((doc) => selectedDocIds.includes(doc.id)).flatMap((doc) => doc.pages), [docs, selectedDocIds]);
  const fullText = useMemo(() => pages.map((page) => `[${page.file} - Hal. ${page.page}]\n${page.text}`).join('\n\n'), [pages]);
  const tokenEstimate = Math.ceil(fullText.length / 4);

  const request = async (prompt: string, context = fullText) => {
    const abort = new AbortController(); controller.current = abort;
    return requestAi('/api/ai/research', { prompt, context }, abort.signal);
  };
  const perform = async (task: Tab, customQuestion?: string) => {
    if (!consentToSend) { setError('Setujui pengiriman sumber ke Gemini terlebih dahulu.'); return; }
    if (!pages.length) { setError('Tambahkan satu atau lebih PDF dan ekstrak teksnya terlebih dahulu.'); return; }
    setBusy(true); setError(''); setResult(''); setAnswer(''); setProgress('Menyiapkan konteks dokumen…');
    try {
      let context = fullText;
      let prompt = '';
      let usedPages: PageText[] = [];
      if (task === 'chat') {
        const query = customQuestion?.trim() || question.trim(); if (!query) throw new Error('Tulis pertanyaan tentang dokumen.');
        setPendingQuestion(query);
        const selected = rankChunks(pages, query, 8); usedPages = selected; context = selected.map((page) => `[${page.file} - Hal. ${page.page}]\n${page.text}`).join('\n\n');
        prompt = `Jawab berdasarkan konteks yang tersedia. Cantumkan sitasi [NamaFile - Hal. X] untuk setiap klaim penting. Jika jawaban tidak ditemukan, katakan tidak ditemukan. Pertanyaan: ${query}`;
        setProgress('Mencari bagian dokumen yang relevan…');
      } else if (task === 'summary') prompt = 'Buat rangkuman terstruktur dalam bahasa Indonesia: ringkasan eksekutif, poin utama, bukti/data penting, kesimpulan, dan hal yang belum jelas. Sertakan sitasi halaman.';
      else if (task === 'flashcards') prompt = 'Buat 8 flashcard belajar dalam format JSON array saja: [{"front":"pertanyaan","back":"jawaban singkat dengan sitasi [NamaFile - Hal. X]"}]. Gunakan fakta dari dokumen.';
      else if (task === 'mindmap') prompt = 'Buat mindmap dalam sintaks Mermaid mindmap yang valid saja, tanpa code fence. Mulai dengan "mindmap" lalu satu root dan cabang indentasi. Maksimal 30 simpul dan 4 tingkat. Label ringkas tanpa tanda kurung atau tanda kutip. Cantumkan sumber halaman secara singkat pada klaim penting.';
      else if (task === 'slides') prompt = `Buat draft presentasi 6 slide dalam JSON array saja: [{"title":"judul","body":"3-5 butir ringkas; tambahkan [NamaFile - Hal. X]"}]. Judul presentasi: ${slideTitle}.`;
      else prompt = `Parafrase isi dokumen secara runtut dalam bahasa Indonesia tanpa mengubah fakta atau angka. Pisahkan berdasarkan dokumen dan cantumkan sitasi halaman. Instruksi tambahan: ${customQuestion || 'Pertahankan istilah teknis penting.'}`;
      setProgress('Meminta analisis ke Gemini…');
      const text = await request(prompt, context);
      if (task === 'chat') { setAnswer(text); setChatHistory((old) => [{ question: customQuestion?.trim() || question.trim(), answer: text, sources: usedPages }, ...old].slice(0, 12)); setQuestion(''); }
      else if (task === 'flashcards') {
        const json = text.match(/\[[\s\S]*\]/)?.[0]; if (!json) throw new Error('Format flashcard tidak terbaca. Coba buat ulang.');
        const parsed = JSON.parse(json) as { front?: string; back?: string }[]; setCards(parsed.filter((card) => card.front && card.back).map((card) => ({ front: card.front!, back: card.back! }))); setCardIndex(0); setFlipped(false); setResult(text);
      } else setResult(text);
    } catch (err) { if (!(err instanceof Error && err.name === 'AbortError')) setError(friendlyError(err)); }
    finally { controller.current = null; setBusy(false); setProgress(''); if (task === 'chat') setPendingQuestion(''); }
  };
  const extractPdfs = async (files: File[]) => {
    const selected = files.filter((file) => /\.(pdf|txt|md|markdown)$/i.test(file.name));
    if (!selected.length) { setError('Pilih file PDF, TXT, atau Markdown.'); return; }
    setBusy(true); cancelled.current = false; setError(''); setProgress('Memuat PDF…');
    try {
      const extracted: StudioDoc[] = [];
      const textFiles = selected.filter((file) => !/\.pdf$/i.test(file.name));
      for (const file of textFiles) {
        if (cancelled.current) break;
        setProgress(`Membaca ${file.name}…`);
        const source = await readTextSource(file);
        if (source) extracted.push(source);
      }
      for (const file of selected.filter((item) => /\.pdf$/i.test(item.name))) {
        if (cancelled.current) break;
        setProgress(`Mengekstrak ${file.name}…`);
        const loadingTask = pdfjs.getDocument({ data: await file.arrayBuffer() }); pdfTask.current = loadingTask;
        const document = await loadingTask.promise;
        const pageTexts: PageText[] = [];
        for (let number = 1; number <= document.numPages; number += 1) {
          if (cancelled.current) break;
          setProgress(`${file.name} · halaman ${number}/${document.numPages}`);
          const page = await document.getPage(number); const content = await page.getTextContent();
          const text = content.items.map((item) => 'str' in item ? item.str : '').join(' ').replace(/\s+/g, ' ').trim();
          if (text) pageTexts.push({ file: file.name, page: number, text });
        }
        extracted.push({ id: `${file.name}-${file.lastModified}-${file.size}`, name: file.name, pages: pageTexts });
      }
      setDocs((old) => [...old.filter((item) => !extracted.some((next) => next.id === item.id)), ...extracted]);
      setSelectedDocIds((old) => [...new Set([...old, ...extracted.map((doc) => doc.id)])]);
      if (!cancelled.current && extracted.every((doc) => !doc.pages.length)) setError('Teks tidak ditemukan. PDF mungkin hasil scan; jalankan OCR lebih dahulu.');
    } catch (err) { if (!cancelled.current) setError(friendlyError(err)); }
    finally { pdfTask.current = null; setBusy(false); setProgress(''); }
  };
  const addNote = () => {
    const content = noteText.trim();
    if (!content) return;
    const id = `note-${Date.now()}`;
    const note: StudioDoc = { id, name: `${noteTitle.trim() || 'Catatan'}.txt`, pages: [{ file: `${noteTitle.trim() || 'Catatan'}.txt`, page: 1, text: content }] };
    setDocs((old) => [...old, note]); setSelectedDocIds((old) => [...old, id]); setNoteText(''); setShowNoteEditor(false);
  };
  const addExampleSource = () => {
    const id = 'example-research-note';
    const name = 'Contoh belajar.txt';
    const example: StudioDoc = { id, name, pages: [{ file: name, page: 1, text: 'Fotosintesis adalah proses tumbuhan mengubah cahaya, air, dan karbon dioksida menjadi gula dan oksigen. Klorofil membantu menangkap energi cahaya. Proses ini terutama berlangsung di daun. Faktor yang memengaruhi lajunya antara lain intensitas cahaya, ketersediaan air, dan karbon dioksida.' }] };
    setDocs((old) => [...old.filter((doc) => doc.id !== id), example]);
    setSelectedDocIds((old) => [...new Set([...old, id])]);
  };
  const exportPptx = async () => { if (!result) return; setBusy(true); setError(''); setProgress('Menyusun slide PowerPoint…'); try { const raw = result.match(/\[[\s\S]*\]/)?.[0]; if (!raw) throw new Error('Draft slide belum berupa struktur yang bisa diekspor. Buat ulang draft PPT.'); const slides = JSON.parse(raw) as { title: string; body: string }[]; const deck = new PptxGenJS(); deck.layout = 'LAYOUT_WIDE'; for (const item of slides) { const slide = deck.addSlide(); slide.background = { color: 'F8FAFC' }; slide.addText(item.title, { x: .7, y: .55, w: 12, h: .8, fontFace: 'Aptos Display', fontSize: 26, bold: true, color: '0F172A' }); slide.addText(item.body.split(/\n|•|;/).filter(Boolean).map((line) => ({ text: line.replace(/^[-*\s]+/, ''), options: { bullet: { indent: 14 }, breakLine: true } })), { x: 1, y: 1.7, w: 11, h: 4.8, fontFace: 'Aptos', fontSize: 18, color: '334155', breakLine: false, paraSpaceAfter: 12 }); slide.addText('Draft AI · verifikasi isi dan sitasi sebelum digunakan', { x: .7, y: 6.9, w: 12, h: .3, fontSize: 9, color: '64748B' }); } const blob = await deck.write({ outputType: 'blob' }) as Blob; saveBlob(blob, 'draft-ai-research.pptx'); setProgress('PPTX berhasil dibuat.'); } catch (err) { setError(friendlyError(err)); } finally { setBusy(false); } };
  const cancel = () => { cancelled.current = true; controller.current?.abort(); void pdfTask.current?.destroy(); setBusy(false); setProgress('Proses dibatalkan.'); };
  const copy = async (value = answer || result) => { try { await navigator.clipboard.writeText(value); setCopied(true); window.setTimeout(() => setCopied(false), 1400); } catch { setError('Clipboard tidak tersedia di browser ini.'); } };

  useEffect(() => {
    if (tab !== 'mindmap' || !result) { setMindmapSvg(''); return; }
    const source = result.replace(/^```(?:mermaid)?\s*/i, '').replace(/```\s*$/, '').trim();
    let active = true;
    mermaid.initialize({ startOnLoad: false, securityLevel: 'strict', theme: 'neutral' });
    void mermaid.render(`research-mindmap-${Date.now()}`, source).then(({ svg }) => { if (active) setMindmapSvg(svg); }).catch(() => { if (active) setMindmapSvg(''); });
    return () => { active = false; };
  }, [tab, result]);

  return <section className="mx-auto max-w-7xl space-y-5">
    <header className="flex flex-wrap items-start justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"><div className="flex items-start gap-3"><span className="rounded-xl bg-violet-100 p-2.5 text-violet-700"><Sparkles size={20}/></span><div><h1 className="text-xl font-bold text-slate-900 sm:text-2xl">Notebook Riset</h1><p className="mt-1 text-sm text-slate-500">Kumpulkan sumber, tanyakan isinya, lalu buat bahan belajar dari dokumenmu.</p></div></div><span className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800">Gemini · konfigurasi server</span></header>
    <div className="space-y-1 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs leading-5 text-slate-600"><p>{language === 'id' ? 'Cara pakai: 1. Tambahkan PDF/TXT atau contoh. 2. Pilih sumber dan jenis hasil (Tanya, Rangkuman, Flashcards, Mindmap, Draft PPT, atau Parafrase). 3. Setujui pengiriman sumber terpilih ke Gemini, lalu jalankan.' : 'How to use: 1. Add a PDF/TXT or the example. 2. Select sources and an output type (Chat, Summary, Flashcards, Mindmap, Slides, or Paraphrase). 3. Consent to sending selected sources to Gemini, then run it.'}<br/>{language === 'id' ? 'Contoh belajar hanya berisi teks sintetis dan disimpan di perangkat. Saat meminta hasil AI, sumber terpilih dikirim ke layanan Gemini. Jangan kirim rahasia atau data pribadi.' : 'The study example contains synthetic text and is stored on this device. When requesting AI output, selected sources are sent to Gemini. Do not send secrets or personal data.'}</p><button type="button" onClick={addExampleSource} className="font-semibold text-blue-700 underline">{language === 'id' ? 'Coba dengan contoh' : 'Try an example'}</button></div>
    <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs leading-5 text-slate-600"><p>PDF diekstrak di browser. Saat kamu bertanya atau membuat bahan di Studio, hanya sumber terpilih dikirim ke server dan diproses Gemini. Jangan kirim data rahasia, identitas, data pasien, atau informasi keuangan pribadi.</p><label className="mt-2 flex items-start gap-2"><input type="checkbox" checked={consentToSend} onChange={(event) => setApprovedSources(event.target.checked ? { ids: selectedDocIds, docs } : null)} className="mt-0.5"/><span>Saya paham sumber pilihan saya akan dikirim ke layanan AI pihak ketiga dan setuju melanjutkan.</span></label></div>
    {error && <div role="alert" className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800"><AlertTriangle size={17} className="mt-0.5 shrink-0"/><div className="flex-1">{error}</div><button type="button" onClick={() => setError('')} aria-label="Tutup pesan"><X size={15}/></button></div>}
    {progress && !(tab === 'chat' && pendingQuestion) && <div role="status" className="flex items-center justify-between gap-3 rounded-xl border border-blue-200 bg-blue-50 p-3 text-sm text-blue-900"><span className="flex items-center gap-2"><LoaderCircle size={16} className="animate-spin"/>{progress}</span>{busy && <button type="button" onClick={cancel} className="rounded-lg border border-blue-300 bg-white px-3 py-1.5 text-xs font-semibold">Batal</button>}</div>}
    <section className="grid gap-4 xl:grid-cols-[280px_minmax(0,1fr)]">
      <div className="min-w-0 space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1" role="tablist" aria-label="Jenis analisis">{TABS.map((item) => <button key={item.id} role="tab" aria-selected={tab === item.id} type="button" onClick={() => setTab(item.id)} className={`shrink-0 rounded-xl border px-3 py-2 text-xs font-semibold transition ${tab === item.id ? 'border-blue-700 bg-blue-700 text-white' : 'border-slate-200 text-slate-600 hover:bg-slate-50'}`}>{item.label}</button>)}</div>
        <div><h2 className="text-lg font-semibold text-slate-900">{TABS.find((item) => item.id === tab)?.title}</h2><p className="mt-1 text-xs text-slate-500">{pages.length} halaman · estimasi {tokenEstimate.toLocaleString('id-ID')} token teks.</p></div>
        {tab === 'paraphrase' && <textarea id="paraphrase-instruction" placeholder="Instruksi tambahan (opsional), misalnya sederhanakan untuk siswa SMA" className="min-h-20 w-full rounded-xl border border-slate-300 p-3 text-sm"/>}
        {tab === 'slides' && <input value={slideTitle} onChange={(e) => setSlideTitle(e.target.value)} aria-label="Judul presentasi" className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm"/>}
        {tab !== 'chat' && <div className="flex flex-wrap gap-2"><button type="button" disabled={busy || !pages.length || !consentToSend} onClick={() => void perform(tab, tab === 'paraphrase' ? (document.getElementById('paraphrase-instruction') as HTMLTextAreaElement | null)?.value : undefined)} className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition disabled:opacity-50">{busy ? <LoaderCircle size={15} className="animate-spin"/> : <Sparkles size={15}/>} {busy ? 'Menganalisis…' : tab === 'slides' ? 'Susun slide' : tab === 'summary' ? 'Buat rangkuman' : tab === 'mindmap' ? 'Buat mindmap' : tab === 'flashcards' ? 'Buat flashcards' : 'Parafrase'}</button>{tab === 'slides' && result && <button type="button" disabled={busy} onClick={() => void exportPptx()} className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700">Unduh PPTX</button>}</div>}
        {busy && tab !== 'chat' && <div className="animate-pulse space-y-2 rounded-xl border border-slate-200 p-4"><div className="h-3 w-2/3 rounded bg-slate-200"/><div className="h-3 w-full rounded bg-slate-200"/><div className="h-3 w-5/6 rounded bg-slate-200"/></div>}
        {tab === 'chat' && <div className="space-y-3">
          <div ref={chatViewport} role="log" aria-live="polite" aria-label="Percakapan AI dengan sumber" className="min-h-64 max-h-[68vh] space-y-5 overflow-y-auto rounded-2xl border border-slate-200 bg-slate-50/70 p-3 sm:p-5">
            {!chatHistory.length && !pendingQuestion && <div className="flex min-h-52 flex-col items-center justify-center px-5 text-center text-slate-500"><span className="mb-3 rounded-2xl bg-blue-100 p-3 text-blue-700"><Bot size={26}/></span><p className="text-sm font-semibold text-slate-700">Percakapanmu dimulai di sini</p><p className="mt-1 max-w-sm text-xs leading-5">Tanyakan sesuatu tentang sumber yang dipilih. Jawaban AI akan muncul sebagai balon chat.</p></div>}
            {chatHistory.slice().reverse().map((item, index) => <div key={`${item.question}-${item.answer.slice(0, 24)}-${index}`} className="space-y-3">
              <div className="flex justify-end gap-2 chat-message-enter"><div className="max-w-[88%] rounded-2xl rounded-br-md bg-blue-600 px-4 py-3 text-sm leading-6 text-white shadow-sm"><p className="whitespace-pre-wrap">{item.question}</p></div><span className="mt-1 grid h-8 w-8 shrink-0 place-items-center rounded-full bg-blue-100 text-blue-700" aria-label="Kamu"><UserRound size={16}/></span></div>
              <div className={`flex items-start gap-2 ${index === chatHistory.length - 1 ? 'chat-message-enter' : ''}`}><span className="mt-1 grid h-8 w-8 shrink-0 place-items-center rounded-full bg-violet-100 text-violet-700" aria-label="AI Research"><Bot size={17}/></span><article className="min-w-0 max-w-[94%] rounded-2xl rounded-bl-md border border-slate-200 bg-white px-4 py-3 shadow-sm sm:px-5"><MarkdownResponse className="text-slate-800">{item.answer}</MarkdownResponse>
                {item.sources.length > 0 && <details className="mt-3 border-t border-slate-100 pt-3"><summary className="cursor-pointer text-[11px] font-bold uppercase tracking-wide text-blue-700">{item.sources.length} bagian sumber digunakan</summary><div className="mt-2 grid gap-2 sm:grid-cols-2">{item.sources.map((source) => <details key={`${source.file}-${source.page}`} className="min-w-0 rounded-lg border border-slate-200 bg-slate-50 p-2"><summary className="cursor-pointer truncate text-xs font-semibold text-blue-800">{source.file} · Hal. {source.page}</summary><p className="mt-2 max-h-36 overflow-auto whitespace-pre-wrap text-[11px] leading-5 text-slate-600">{source.text}</p></details>)}</div></details>}
                {index === chatHistory.length - 1 && <button type="button" onClick={() => void copy(item.answer)} className="mt-3 inline-flex items-center gap-2 text-xs font-semibold text-blue-700 hover:text-blue-900">{copied ? <Check size={14}/> : <Clipboard size={14}/>} Salin jawaban</button>}
              </article></div>
            </div>)}
            {pendingQuestion && <div className="space-y-3">
              <div className="flex justify-end gap-2 chat-message-enter"><div className="max-w-[88%] rounded-2xl rounded-br-md bg-blue-600 px-4 py-3 text-sm leading-6 text-white shadow-sm"><p className="whitespace-pre-wrap">{pendingQuestion}</p></div><span className="mt-1 grid h-8 w-8 shrink-0 place-items-center rounded-full bg-blue-100 text-blue-700"><UserRound size={16}/></span></div>
              <div className="flex items-start gap-2" role="status" aria-label="AI sedang menyiapkan jawaban"><span className="mt-1 grid h-8 w-8 shrink-0 place-items-center rounded-full bg-violet-100 text-violet-700"><Bot size={17}/></span><div className="flex items-center gap-3 rounded-2xl rounded-bl-md border border-slate-200 bg-white px-4 py-3 shadow-sm"><span className="text-xs font-medium text-slate-500">AI sedang membaca sumber</span><span className="flex gap-1"><i className="chat-typing-dot"/><i className="chat-typing-dot chat-typing-dot-delay-1"/><i className="chat-typing-dot chat-typing-dot-delay-2"/></span><button type="button" onClick={() => controller.current?.abort()} className="ml-1 text-xs font-semibold text-blue-700 hover:underline">Batal</button></div></div>
            </div>}
          </div>
          <form onSubmit={(e) => { e.preventDefault(); void perform('chat'); }} className="flex gap-2">
            <input value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="Tanyakan isi dokumen…" className="min-w-0 flex-1 rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm shadow-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100" aria-label="Pertanyaan tentang sumber"/>
            <button disabled={busy || !question.trim() || !pages.length || !consentToSend} className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"><Send size={15}/><span className="hidden sm:inline">{busy ? 'Mencari…' : 'Tanya'}</span></button>
          </form>
        </div>}
        {tab === 'flashcards' && cards.length > 0 && <div className="space-y-3"><div role="button" tabIndex={0} onClick={() => setFlipped((value) => !value)} onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); setFlipped((value) => !value); } }} className="min-h-52 w-full cursor-pointer rounded-2xl border border-violet-200 bg-violet-50 p-6 text-center text-lg font-semibold leading-8 text-slate-900"><span className="mb-3 block text-xs uppercase tracking-widest text-violet-700">{flipped ? 'Jawaban' : 'Pertanyaan'} · klik untuk balik</span><MarkdownResponse className="text-center text-slate-900">{flipped ? cards[cardIndex]?.back ?? '' : cards[cardIndex]?.front ?? ''}</MarkdownResponse></div><div className="flex items-center justify-between"><button type="button" onClick={() => { setCardIndex((i) => (i - 1 + cards.length) % cards.length); setFlipped(false); }} className="rounded-lg border px-3 py-2 text-sm">Sebelumnya</button><span className="text-xs text-slate-500">{cardIndex + 1} / {cards.length}</span><button type="button" onClick={() => { setCardIndex((i) => (i + 1) % cards.length); setFlipped(false); }} className="rounded-lg border px-3 py-2 text-sm">Berikutnya</button></div></div>}
        {tab === 'mindmap' && result && <div className="overflow-auto rounded-xl border border-slate-200 bg-white p-3">{mindmapSvg ? <div className="mx-auto min-w-[540px] max-w-full" role="img" aria-label="Mindmap hasil analisis" dangerouslySetInnerHTML={{ __html: mindmapSvg }}/> : <p className="text-sm text-slate-500">Mindmap belum dapat dirender. Coba buat ulang.</p>}</div>}
        {(tab === 'summary' || tab === 'paraphrase') && result && <article className="max-h-[60vh] overflow-auto rounded-xl border border-slate-200 bg-slate-50 p-4"><MarkdownResponse>{result}</MarkdownResponse></article>}
        {tab === 'slides' && result && <div className="grid gap-3 sm:grid-cols-2">{parseSlideDraft(result)?.map((slide, index) => <article key={`${slide.title}-${index}`} className="rounded-xl border border-slate-200 bg-slate-50 p-4"><p className="mb-2 text-[10px] font-semibold uppercase tracking-widest text-blue-700">Slide {index + 1}</p><h3 className="mb-2 text-base font-bold text-slate-900">{slide.title}</h3><MarkdownResponse>{slide.body}</MarkdownResponse></article>) ?? <article className="max-h-[60vh] overflow-auto rounded-xl border border-slate-200 bg-slate-50 p-4"><MarkdownResponse>{result}</MarkdownResponse></article>}</div>}
      </div>
      <aside className="order-first space-y-4">
        <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"><div className="flex items-center justify-between gap-2"><div><h2 className="flex items-center gap-2 font-semibold text-slate-900"><BookOpen size={16}/> Sumber</h2><p className="mt-1 text-xs text-slate-500">{selectedDocIds.length} dipilih · {docs.length} sumber</p></div><label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white"><Upload size={14}/> Impor<input type="file" accept="application/pdf,.pdf,text/plain,.txt,text/markdown,.md,.markdown" multiple disabled={busy} onChange={(e) => { void extractPdfs(Array.from(e.target.files ?? [])); e.currentTarget.value = ''; }} className="sr-only"/></label></div>
          {docs.length === 0 ? <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-5 text-center"><FileText className="mx-auto text-slate-400" size={24}/><p className="mt-2 text-xs text-slate-500">Tambahkan PDF, TXT, Markdown, atau catatan untuk membuat notebook.</p></div> : <div className="max-h-64 space-y-2 overflow-y-auto">{docs.map((doc) => <div key={doc.id} className={`flex items-center gap-2 rounded-lg p-2.5 ${selectedDocIds.includes(doc.id) ? 'bg-blue-50' : 'bg-slate-50'}`}><input type="checkbox" checked={selectedDocIds.includes(doc.id)} onChange={(event) => {
            const next = event.target.checked ? [...selectedDocIds, doc.id] : selectedDocIds.filter(id => id !== doc.id);
            lastSelection = new Set(next);
            setSelectedDocIds(next);
          }} aria-label={`Gunakan ${doc.name} sebagai sumber`} className="accent-blue-600"/><FileText size={15} className="shrink-0 text-blue-600"/><span className="min-w-0 flex-1"><span className="block truncate text-xs font-medium text-slate-800">{doc.name}</span><span className="text-[10px] text-slate-500">{doc.pages.length} halaman teks</span></span><button type="button" onClick={() => { setDocs((old) => old.filter((item) => item.id !== doc.id)); setSelectedDocIds((old) => old.filter((id) => id !== doc.id)); }} aria-label={`Hapus ${doc.name}`} className="rounded-md p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-700"><Trash2 size={14}/></button></div>)}</div>}
          <button type="button" onClick={() => setShowNoteEditor((open) => !open)} className="w-full rounded-lg border border-slate-200 px-3 py-2 text-left text-xs font-semibold text-slate-700"><Plus size={14} className="mr-1 inline"/> Tambah catatan sebagai sumber</button>
          {showNoteEditor && <div className="space-y-2 rounded-xl border border-slate-200 p-3"><input value={noteTitle} onChange={(event) => setNoteTitle(event.target.value)} placeholder="Judul catatan" className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"/><textarea value={noteText} onChange={(event) => setNoteText(event.target.value)} placeholder="Tempel teks atau tulis catatan…" className="min-h-24 w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"/><button type="button" onClick={addNote} disabled={!noteText.trim()} className="rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50">Simpan catatan</button></div>}
          <p className="text-[10px] leading-4 text-slate-500">Pilih sumber yang ingin dipakai. PDF diekstrak lokal; sumber terpilih dikirim ke server hanya saat kamu meminta jawaban atau bahan.</p>
        </section>
        {fullText && <details className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"><summary className="cursor-pointer text-sm font-semibold text-slate-800">Pratinjau teks sumber</summary><pre className="mt-3 max-h-60 overflow-auto whitespace-pre-wrap text-[10px] leading-5 text-slate-600">{fullText.slice(0, 12000)}{fullText.length > 12000 ? '\n… pratinjau dipotong' : ''}</pre></details>}
      </aside>
    </section>
    <p className="text-center text-[11px] leading-5 text-slate-500">Jawaban AI dapat keliru. Periksa kembali kutipan pada dokumen asli. Teks sumber terpilih dikirim ke Gemini saat kamu meminta analisis.</p>
  </section>;
}
