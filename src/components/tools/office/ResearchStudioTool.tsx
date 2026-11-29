import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, BookOpen, Check, Clipboard, FileText, KeyRound, LoaderCircle, Plus, Send, Settings2, Sparkles, Trash2, Upload, X } from 'lucide-react';
import * as pdfjs from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import PptxGenJS from 'pptxgenjs';
import mermaid from 'mermaid';

pdfjs.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
type Tab = 'chat' | 'summary' | 'flashcards' | 'mindmap' | 'slides' | 'paraphrase';
type PageText = { file: string; page: number; text: string };
type StudioDoc = { id: string; name: string; pages: PageText[] };
const KEY = 'fwt_gemini_studio_api_key';
const MODEL = 'gemini-2.5-flash';
const TABS: { id: Tab; label: string; title: string }[] = [
  { id: 'chat', label: 'Tanya dokumen', title: 'Tanya & Chat Dokumen' }, { id: 'summary', label: 'Rangkuman', title: 'Rangkuman otomatis' },
  { id: 'flashcards', label: 'Flashcards', title: 'Flashcards interaktif' }, { id: 'mindmap', label: 'Mindmap', title: 'Mindmap visual' },
  { id: 'slides', label: 'Draft PPT', title: 'Generator draft PPT' }, { id: 'paraphrase', label: 'Parafrase', title: 'Parafrase dokumen' },
];
function friendlyError(error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  if (message.includes('429') || message.includes('RESOURCE_EXHAUSTED')) return 'Kuota atau batas permintaan Gemini tercapai (429). Tunggu sebentar atau ganti API key.';
  if (message.includes('403')) return 'Akses Gemini ditolak (403). Periksa API key dan akses model di Google AI Studio.';
  if (message.includes('400')) return 'Permintaan ditolak (400). Ringkas dokumen yang dipilih atau periksa API key/model.';
  if (message.includes('404')) return 'Model tidak tersedia untuk API key ini (404). Periksa akses model di Google AI Studio.';
  if (message.includes('API_KEY_INVALID') || message.includes('API key not valid')) return 'API key tidak valid. Periksa atau ganti key di Pengaturan.';
  if (message.includes('AbortError')) return 'Proses dibatalkan.';
  return message;
}
function rankChunks(pages: PageText[], query: string, limit: number) {
  const words = [...new Set(query.toLocaleLowerCase().match(/[\p{L}\p{N}]{3,}/gu) ?? [])];
  return pages.map((page) => ({ ...page, score: words.reduce((total, word) => total + (page.text.toLocaleLowerCase().split(word).length - 1), 0) }))
    .sort((a, b) => b.score - a.score).slice(0, limit).map(({ score: _score, ...page }) => page);
}
function saveBlob(blob: Blob, name: string) { const url = URL.createObjectURL(blob); const anchor = document.createElement('a'); anchor.href = url; anchor.download = name; anchor.click(); window.setTimeout(() => URL.revokeObjectURL(url), 30_000); }

export function ResearchStudioTool() {
  const [tab, setTab] = useState<Tab>('chat');
  const [apiKey, setApiKey] = useState(() => localStorage.getItem(KEY) ?? '');
  const [keyDraft, setKeyDraft] = useState(() => localStorage.getItem(KEY) ?? '');
  const [showSettings, setShowSettings] = useState(!localStorage.getItem(KEY));
  const [docs, setDocs] = useState<StudioDoc[]>([]);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState('');
  const [error, setError] = useState('');
  const [result, setResult] = useState('');
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');
  const [chatHistory, setChatHistory] = useState<{ question: string; answer: string }[]>([]);
  const [cards, setCards] = useState<{ front: string; back: string }[]>([]);
  const [cardIndex, setCardIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [slideTitle, setSlideTitle] = useState('Ringkasan penelitian');
  const [copied, setCopied] = useState(false);
  const controller = useRef<AbortController | null>(null);
  const cancelled = useRef(false);
  const pdfTask = useRef<pdfjs.PDFDocumentLoadingTask | null>(null);
  const [mindmapSvg, setMindmapSvg] = useState('');
  const pages = useMemo(() => docs.flatMap((doc) => doc.pages), [docs]);
  const fullText = useMemo(() => pages.map((page) => `[${page.file} - Hal. ${page.page}]\n${page.text}`).join('\n\n'), [pages]);
  const tokenEstimate = Math.ceil(fullText.length / 4);

  const request = async (prompt: string, context = fullText) => {
    if (!apiKey.trim()) { setShowSettings(true); throw new Error('Tambahkan API key Google AI Studio terlebih dahulu.'); }
    const abort = new AbortController(); controller.current = abort;
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey.trim() }, signal: abort.signal,
      body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: `${prompt}\n\nKONTEKS DOKUMEN (kutip sumber dengan format [NamaFile - Hal. X], jangan mengarang kutipan):\n${context}` }] }], generationConfig: { temperature: 0.35 } }),
    });
    const payload = await response.json() as { candidates?: { content?: { parts?: { text?: string }[] } }[]; error?: { message?: string; status?: string } };
    if (!response.ok) throw new Error(`${response.status} ${payload.error?.status ?? ''} ${payload.error?.message ?? ''}`.trim());
    const text = payload.candidates?.[0]?.content?.parts?.map((part) => part.text ?? '').join('').trim();
    if (!text) throw new Error('Gemini tidak mengembalikan teks. Coba lagi atau ubah permintaan.');
    return text;
  };
  const perform = async (task: Tab, customQuestion?: string) => {
    if (!pages.length) { setError('Tambahkan satu atau lebih PDF dan ekstrak teksnya terlebih dahulu.'); return; }
    setBusy(true); setError(''); setResult(''); setAnswer(''); setProgress('Menyiapkan konteks dokumen…');
    try {
      let context = fullText;
      let prompt = '';
      if (task === 'chat') {
        const query = customQuestion?.trim() || question.trim(); if (!query) throw new Error('Tulis pertanyaan tentang dokumen.');
        const selected = rankChunks(pages, query, 8); context = selected.map((page) => `[${page.file} - Hal. ${page.page}]\n${page.text}`).join('\n\n');
        prompt = `Jawab berdasarkan konteks yang tersedia. Cantumkan sitasi [NamaFile - Hal. X] untuk setiap klaim penting. Jika jawaban tidak ditemukan, katakan tidak ditemukan. Pertanyaan: ${query}`;
        setProgress('Mencari bagian dokumen yang relevan…');
      } else if (task === 'summary') prompt = 'Buat rangkuman terstruktur dalam bahasa Indonesia: ringkasan eksekutif, poin utama, bukti/data penting, kesimpulan, dan hal yang belum jelas. Sertakan sitasi halaman.';
      else if (task === 'flashcards') prompt = 'Buat 8 flashcard belajar dalam format JSON array saja: [{"front":"pertanyaan","back":"jawaban singkat dengan sitasi [NamaFile - Hal. X]"}]. Gunakan fakta dari dokumen.';
      else if (task === 'mindmap') prompt = 'Buat mindmap dalam sintaks Mermaid mindmap yang valid saja, tanpa code fence. Mulai dengan "mindmap" lalu satu root dan cabang indentasi. Maksimal 30 simpul dan 4 tingkat. Label ringkas tanpa tanda kurung atau tanda kutip. Cantumkan sumber halaman secara singkat pada klaim penting.';
      else if (task === 'slides') prompt = `Buat draft presentasi 6 slide dalam JSON array saja: [{"title":"judul","body":"3-5 butir ringkas; tambahkan [NamaFile - Hal. X]"}]. Judul presentasi: ${slideTitle}.`;
      else prompt = `Parafrase isi dokumen secara runtut dalam bahasa Indonesia tanpa mengubah fakta atau angka. Pisahkan berdasarkan dokumen dan cantumkan sitasi halaman. Instruksi tambahan: ${customQuestion || 'Pertahankan istilah teknis penting.'}`;
      setProgress('Meminta analisis ke Gemini…');
      const text = await request(prompt, context);
      if (task === 'chat') { setAnswer(text); setChatHistory((old) => [{ question: customQuestion?.trim() || question.trim(), answer: text }, ...old].slice(0, 12)); setQuestion(''); }
      else if (task === 'flashcards') {
        const json = text.match(/\[[\s\S]*\]/)?.[0]; if (!json) throw new Error('Format flashcard tidak terbaca. Coba buat ulang.');
        const parsed = JSON.parse(json) as { front?: string; back?: string }[]; setCards(parsed.filter((card) => card.front && card.back).map((card) => ({ front: card.front!, back: card.back! }))); setCardIndex(0); setFlipped(false); setResult(text);
      } else setResult(text);
    } catch (err) { if (!(err instanceof Error && err.name === 'AbortError')) setError(friendlyError(err)); }
    finally { controller.current = null; setBusy(false); setProgress(''); }
  };
  const extractPdfs = async (files: File[]) => {
    const selected = files.filter((file) => file.type === 'application/pdf' || file.name.toLocaleLowerCase().endsWith('.pdf'));
    if (!selected.length) { setError('Pilih file PDF.'); return; }
    setBusy(true); cancelled.current = false; setError(''); setProgress('Memuat PDF…');
    try {
      const extracted: StudioDoc[] = [];
      for (const file of selected) {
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
      if (!cancelled.current && extracted.every((doc) => !doc.pages.length)) setError('Teks tidak ditemukan. PDF mungkin hasil scan; jalankan OCR lebih dahulu.');
    } catch (err) { if (!cancelled.current) setError(friendlyError(err)); }
    finally { pdfTask.current = null; setBusy(false); setProgress(''); }
  };
  const testKey = async () => { setBusy(true); setError(''); setProgress('Menguji koneksi…'); try { const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': keyDraft.trim() }, body: JSON.stringify({ contents: [{ parts: [{ text: 'Balas hanya: OK' }] }] }) }); const data = await response.json() as { error?: { message?: string } }; if (!response.ok) throw new Error(`${response.status} ${data.error?.message ?? ''}`); localStorage.setItem(KEY, keyDraft.trim()); setApiKey(keyDraft.trim()); setError(''); setProgress('Koneksi berhasil. API key tersimpan di perangkat ini.'); } catch (err) { setError(friendlyError(err)); setProgress(''); } finally { setBusy(false); } };
  const saveKey = () => { const key = keyDraft.trim(); if (key) { localStorage.setItem(KEY, key); setApiKey(key); setShowSettings(false); setError(''); } };
  const clearKey = () => { localStorage.removeItem(KEY); setApiKey(''); setKeyDraft(''); setShowSettings(true); };
  const exportPptx = async () => { if (!result) return; setBusy(true); setError(''); setProgress('Menyusun slide PowerPoint…'); try { const raw = result.match(/\[[\s\S]*\]/)?.[0]; if (!raw) throw new Error('Draft slide belum berupa struktur yang bisa diekspor. Buat ulang draft PPT.'); const slides = JSON.parse(raw) as { title: string; body: string }[]; const deck = new PptxGenJS(); deck.layout = 'LAYOUT_WIDE'; for (const item of slides) { const slide = deck.addSlide(); slide.background = { color: 'F8FAFC' }; slide.addText(item.title, { x: .7, y: .55, w: 12, h: .8, fontFace: 'Aptos Display', fontSize: 26, bold: true, color: '0F172A' }); slide.addText(item.body.split(/\n|•|;/).filter(Boolean).map((line) => ({ text: line.replace(/^[-*\s]+/, ''), options: { bullet: { indent: 14 }, breakLine: true } })), { x: 1, y: 1.7, w: 11, h: 4.8, fontFace: 'Aptos', fontSize: 18, color: '334155', breakLine: false, paraSpaceAfter: 12 }); slide.addText('Draft AI · verifikasi isi dan sitasi sebelum digunakan', { x: .7, y: 6.9, w: 12, h: .3, fontSize: 9, color: '64748B' }); } const blob = await deck.write({ outputType: 'blob' }) as Blob; saveBlob(blob, 'draft-ai-research.pptx'); setProgress('PPTX berhasil dibuat.'); } catch (err) { setError(friendlyError(err)); } finally { setBusy(false); } };
  const cancel = () => { cancelled.current = true; controller.current?.abort(); void pdfTask.current?.destroy(); setBusy(false); setProgress('Proses dibatalkan.'); };
  const copy = async () => { try { await navigator.clipboard.writeText(answer || result); setCopied(true); window.setTimeout(() => setCopied(false), 1400); } catch { setError('Clipboard tidak tersedia di browser ini.'); } };

  useEffect(() => {
    if (tab !== 'mindmap' || !result) { setMindmapSvg(''); return; }
    const source = result.replace(/^```(?:mermaid)?\s*/i, '').replace(/```\s*$/, '').trim();
    let active = true;
    mermaid.initialize({ startOnLoad: false, securityLevel: 'strict', theme: 'neutral' });
    void mermaid.render(`research-mindmap-${Date.now()}`, source).then(({ svg }) => { if (active) setMindmapSvg(svg); }).catch(() => { if (active) setMindmapSvg(''); });
    return () => { active = false; };
  }, [tab, result]);

  return <section className="mx-auto max-w-7xl space-y-5">
    <header className="flex flex-wrap items-start justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"><div className="flex items-start gap-3"><span className="rounded-xl bg-violet-100 p-2.5 text-violet-700"><Sparkles size={20}/></span><div><h1 className="text-xl font-bold text-slate-900 sm:text-2xl">AI Research Studio</h1><p className="mt-1 text-sm text-slate-500">Baca, rangkum, dan tanya beberapa dokumen langsung dari browser.</p></div></div><button type="button" onClick={() => setShowSettings((open) => !open)} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"><Settings2 size={16}/> Pengaturan API</button></header>
    {showSettings && <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"><h2 className="flex items-center gap-2 font-semibold text-slate-900"><KeyRound size={17}/> Gemini API key · BYOK</h2><p className="text-xs leading-5 text-slate-500">Key hanya disimpan di localStorage perangkat ini dan dipakai langsung oleh browser ke Google Gemini. Jangan gunakan perangkat bersama. {apiKey ? 'Key tersimpan.' : 'Belum ada key tersimpan.'}</p><div className="flex flex-col gap-2 sm:flex-row"><input type="password" autoComplete="off" value={keyDraft} onChange={(e) => setKeyDraft(e.target.value)} placeholder="Tempel API key Google AI Studio" className="min-w-0 flex-1 rounded-xl border border-slate-300 px-3 py-2.5 text-sm"/><button type="button" onClick={saveKey} disabled={!keyDraft.trim()} className="rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">Simpan</button><button type="button" onClick={() => void testKey()} disabled={!keyDraft.trim() || busy} className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 disabled:opacity-50">{busy ? <LoaderCircle size={15} className="animate-spin"/> : <Check size={15}/>} Uji koneksi</button>{apiKey && <button type="button" onClick={clearKey} className="rounded-xl border border-rose-200 px-4 py-2.5 text-sm font-semibold text-rose-700">Hapus key</button>}</div><a className="text-xs font-semibold text-blue-700 underline" href="https://aistudio.google.com/app/apikey" target="_blank" rel="noreferrer">Buat API key di Google AI Studio</a></section>}
    {error && <div role="alert" className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800"><AlertTriangle size={17} className="mt-0.5 shrink-0"/><div className="flex-1">{error}{/429|403|400|API key/i.test(error) && <button type="button" onClick={() => setShowSettings(true)} className="ml-2 font-semibold underline">Ganti API key</button>}</div><button type="button" onClick={() => setError('')} aria-label="Tutup pesan"><X size={15}/></button></div>}
    {progress && <div role="status" className="flex items-center justify-between gap-3 rounded-xl border border-blue-200 bg-blue-50 p-3 text-sm text-blue-900"><span className="flex items-center gap-2"><LoaderCircle size={16} className="animate-spin"/>{progress}</span>{busy && <button type="button" onClick={cancel} className="rounded-lg border border-blue-300 bg-white px-3 py-1.5 text-xs font-semibold">Batal</button>}</div>}
    <section className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
      <div className="min-w-0 space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1" role="tablist" aria-label="Jenis analisis">{TABS.map((item) => <button key={item.id} role="tab" aria-selected={tab === item.id} type="button" onClick={() => setTab(item.id)} className={`shrink-0 rounded-xl border px-3 py-2 text-xs font-semibold transition ${tab === item.id ? 'border-blue-700 bg-blue-700 text-white' : 'border-slate-200 text-slate-600 hover:bg-slate-50'}`}>{item.label}</button>)}</div>
        <div><h2 className="text-lg font-semibold text-slate-900">{TABS.find((item) => item.id === tab)?.title}</h2><p className="mt-1 text-xs text-slate-500">{pages.length} halaman · estimasi {tokenEstimate.toLocaleString('id-ID')} token teks.</p></div>
        {tab === 'chat' && <form onSubmit={(e) => { e.preventDefault(); void perform('chat'); }} className="flex flex-col gap-2 sm:flex-row"><input value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="Tanyakan isi dokumen…" className="min-w-0 flex-1 rounded-xl border border-slate-300 px-3 py-2.5 text-sm"/><button disabled={busy || !question.trim() || !pages.length} className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50"><Send size={15}/>{busy ? 'Mencari…' : 'Tanya'}</button></form>}
        {tab === 'paraphrase' && <textarea id="paraphrase-instruction" placeholder="Instruksi tambahan (opsional), misalnya sederhanakan untuk siswa SMA" className="min-h-20 w-full rounded-xl border border-slate-300 p-3 text-sm"/>}
        {tab === 'slides' && <input value={slideTitle} onChange={(e) => setSlideTitle(e.target.value)} aria-label="Judul presentasi" className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm"/>}
        {tab !== 'chat' && <div className="flex flex-wrap gap-2"><button type="button" disabled={busy || !pages.length} onClick={() => void perform(tab, tab === 'paraphrase' ? (document.getElementById('paraphrase-instruction') as HTMLTextAreaElement | null)?.value : undefined)} className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition disabled:opacity-50">{busy ? <LoaderCircle size={15} className="animate-spin"/> : <Sparkles size={15}/>} {busy ? 'Menganalisis…' : tab === 'slides' ? 'Susun slide' : tab === 'summary' ? 'Buat rangkuman' : tab === 'mindmap' ? 'Buat mindmap' : tab === 'flashcards' ? 'Buat flashcards' : 'Parafrase'}</button>{tab === 'slides' && result && <button type="button" disabled={busy} onClick={() => void exportPptx()} className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700">Unduh PPTX</button>}</div>}
        {busy && <div className="animate-pulse space-y-2 rounded-xl border border-slate-200 p-4"><div className="h-3 w-2/3 rounded bg-slate-200"/><div className="h-3 w-full rounded bg-slate-200"/><div className="h-3 w-5/6 rounded bg-slate-200"/></div>}
        {tab === 'chat' && <div className="space-y-3">{answer && <article className="rounded-xl border border-blue-100 bg-blue-50/60 p-4"><h3 className="mb-2 text-xs font-bold text-slate-700">Jawaban terbaru</h3><p className="whitespace-pre-wrap text-sm leading-6 text-slate-800">{answer}</p><button type="button" onClick={() => void copy()} className="mt-3 inline-flex items-center gap-2 text-xs font-semibold text-blue-700">{copied ? <Check size={14}/> : <Clipboard size={14}/>} Salin jawaban</button></article>}{chatHistory.slice(answer ? 1 : 0).map((item, i) => <article key={`${item.question}-${i}`} className="rounded-xl border border-slate-200 p-3"><p className="text-xs font-semibold text-slate-600">{item.question}</p><p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-700">{item.answer}</p></article>)}</div>}
        {tab === 'flashcards' && cards.length > 0 && <div className="space-y-3"><button type="button" onClick={() => setFlipped((value) => !value)} className="min-h-52 w-full rounded-2xl border border-violet-200 bg-violet-50 p-6 text-center text-lg font-semibold leading-8 text-slate-900"><span className="mb-3 block text-xs uppercase tracking-widest text-violet-700">{flipped ? 'Jawaban' : 'Pertanyaan'} · klik untuk balik</span>{flipped ? cards[cardIndex]?.back : cards[cardIndex]?.front}</button><div className="flex items-center justify-between"><button type="button" onClick={() => { setCardIndex((i) => (i - 1 + cards.length) % cards.length); setFlipped(false); }} className="rounded-lg border px-3 py-2 text-sm">Sebelumnya</button><span className="text-xs text-slate-500">{cardIndex + 1} / {cards.length}</span><button type="button" onClick={() => { setCardIndex((i) => (i + 1) % cards.length); setFlipped(false); }} className="rounded-lg border px-3 py-2 text-sm">Berikutnya</button></div></div>}
        {tab === 'mindmap' && result && <div className="overflow-auto rounded-xl border border-slate-200 bg-white p-3">{mindmapSvg ? <div className="mx-auto min-w-[540px] max-w-full" role="img" aria-label="Mindmap hasil analisis" dangerouslySetInnerHTML={{ __html: mindmapSvg }}/> : <p className="text-sm text-slate-500">Mindmap belum dapat dirender. Coba buat ulang.</p>}</div>}
        {(tab === 'summary' || tab === 'paraphrase' || (tab === 'slides' && result)) && result && <article className="max-h-[60vh] overflow-auto whitespace-pre-wrap rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm leading-6 text-slate-800">{result}</article>}
      </div>
      <aside className="space-y-4">
        <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"><div className="flex items-center justify-between gap-2"><div><h2 className="flex items-center gap-2 font-semibold text-slate-900"><BookOpen size={16}/> Dokumen PDF</h2><p className="mt-1 text-xs text-slate-500">{docs.length} file · {pages.length} halaman terbaca</p></div><label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white"><Upload size={14}/> Tambah<input type="file" accept="application/pdf,.pdf" multiple disabled={busy} onChange={(e) => { void extractPdfs(Array.from(e.target.files ?? [])); e.currentTarget.value = ''; }} className="sr-only"/></label></div>
          {docs.length === 0 ? <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-5 text-center"><FileText className="mx-auto text-slate-400" size={24}/><p className="mt-2 text-xs text-slate-500">Pilih beberapa PDF untuk mulai meneliti.</p></div> : <div className="max-h-64 space-y-2 overflow-y-auto">{docs.map((doc) => <div key={doc.id} className="flex items-center gap-2 rounded-lg bg-slate-50 p-2.5"><FileText size={15} className="shrink-0 text-blue-600"/><span className="min-w-0 flex-1"><span className="block truncate text-xs font-medium text-slate-800">{doc.name}</span><span className="text-[10px] text-slate-500">{doc.pages.length} halaman bert teks</span></span><button type="button" onClick={() => setDocs((old) => old.filter((item) => item.id !== doc.id))} aria-label={`Hapus ${doc.name}`} className="rounded-md p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-700"><Trash2 size={14}/></button></div>)}</div>}
          <p className="text-[10px] leading-4 text-slate-500">PDF diproses lokal untuk ekstraksi. Saat analisis diminta, teks konteks dikirim langsung dari browser ke Google Gemini.</p>
        </section>
        {fullText && <details className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"><summary className="cursor-pointer text-sm font-semibold text-slate-800">Pratinjau teks sumber</summary><pre className="mt-3 max-h-60 overflow-auto whitespace-pre-wrap text-[10px] leading-5 text-slate-600">{fullText.slice(0, 12000)}{fullText.length > 12000 ? '\n… pratinjau dipotong' : ''}</pre></details>}
      </aside>
    </section>
    <p className="text-center text-[11px] leading-5 text-slate-500">Jawaban AI dapat keliru. Periksa kembali kutipan ke dokumen asli. API key tersimpan di browser ini; teks dokumen hanya dikirim ke Gemini ketika kamu meminta analisis.</p>
  </section>;
}
