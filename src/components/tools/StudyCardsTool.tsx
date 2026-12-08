import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { BookOpenCheck, Check, Download, FileUp, Pencil, Plus, RotateCcw, Shuffle, Trash2, X } from 'lucide-react';
import { createQuizRound, parseBulkStudyCards, parseStudyCards, validateStudyCards, type StudyCard } from '../../utils/study-cards.mjs';

const STORAGE_KEY = 'fwt.study-cards.v1';
const samples: StudyCard[] = [
  { id: 'sample-photosynthesis', front: 'Apa fungsi utama fotosintesis?', back: 'Mengubah energi cahaya menjadi energi kimia yang tersimpan dalam glukosa.' },
  { id: 'sample-chlorophyll', front: 'Pigmen apa yang menangkap cahaya untuk fotosintesis?', back: 'Klorofil.' },
  { id: 'sample-stomata', front: 'Apa fungsi stomata pada daun?', back: 'Mengatur pertukaran gas dan penguapan air.' },
  { id: 'sample-carbon', front: 'Gas apa yang diserap tumbuhan saat fotosintesis?', back: 'Karbon dioksida (CO₂).' },
  { id: 'sample-oxygen', front: 'Gas apa yang dilepas sebagai hasil fotosintesis?', back: 'Oksigen (O₂).' },
];
const id = () => globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;
const button = 'inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-blue-600';
const primary = `${button} bg-blue-700 text-white hover:bg-blue-800`;
const secondary = `${button} border border-slate-300 bg-white text-slate-700 hover:bg-slate-50`;
const input = 'mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-100';

function readCards() {
  try { return parseStudyCards(localStorage.getItem(STORAGE_KEY) || '[]'); } catch { return []; }
}
function downloadJson(cards: StudyCard[]) {
  const url = URL.createObjectURL(new Blob([JSON.stringify({ version: 1, cards }, null, 2)], { type: 'application/json' }));
  const anchor = document.createElement('a'); anchor.href = url; anchor.download = 'kartu-belajar.json'; anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function StudyCardsTool() {
  const [cards, setCards] = useState<StudyCard[]>(readCards);
  const [front, setFront] = useState(''); const [back, setBack] = useState(''); const [editingId, setEditingId] = useState('');
  const [bulkText, setBulkText] = useState(''); const [mode, setMode] = useState<'manage' | 'study' | 'quiz'>('manage');
  const [studyIndex, setStudyIndex] = useState(0); const [showAnswer, setShowAnswer] = useState(false); const [remembered, setRemembered] = useState<string[]>([]);
  const [quiz, setQuiz] = useState<ReturnType<typeof createQuizRound>>([]); const [quizIndex, setQuizIndex] = useState(0); const [quizAnswer, setQuizAnswer] = useState(''); const [quizScore, setQuizScore] = useState(0); const [error, setError] = useState(''); const [message, setMessage] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  const current = cards[studyIndex]; const currentQuiz = quiz[quizIndex];
  const savedCount = useMemo(() => cards.length, [cards]);

  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(validateStudyCards(cards))); }
    catch { setError('Kartu tidak dapat disimpan di browser. Ekspor kartu sebagai cadangan.'); }
  }, [cards]);

  const saveCard = (event: FormEvent) => {
    event.preventDefault(); setError(''); setMessage('');
    const next = { id: editingId || id(), front: front.trim(), back: back.trim() };
    try { validateStudyCards([...cards.filter((card) => card.id !== editingId), next]); }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Kartu tidak valid.'); return; }
    setCards((existing) => editingId ? existing.map((card) => card.id === editingId ? next : card) : [...existing, next]);
    setFront(''); setBack(''); setEditingId(''); setMessage(editingId ? 'Kartu diperbarui.' : 'Kartu ditambahkan.');
  };
  const editCard = (card: StudyCard) => { setEditingId(card.id); setFront(card.front); setBack(card.back); setMode('manage'); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  const deleteCard = (cardId: string) => { setCards((existing) => existing.filter((card) => card.id !== cardId)); setRemembered((existing) => existing.filter((value) => value !== cardId)); setMessage('Kartu dihapus.'); };
  const importBulk = () => {
    setError(''); setMessage('');
    try {
      const parsed = parseBulkStudyCards(bulkText).map((card) => ({ ...card, id: id() }));
      const next = [...cards, ...parsed]; validateStudyCards(next); setCards(next); setBulkText(''); setMessage(`${parsed.length} kartu berhasil ditambahkan.`);
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Format kartu tidak terbaca.'); }
  };
  const importJson = async (file?: File) => {
    if (!file) return;
    setError('');
    try {
      const raw = JSON.parse(await file.text()) as unknown;
      const incoming = Array.isArray(raw) ? raw : raw && typeof raw === 'object' && 'cards' in raw ? (raw as { cards: unknown }).cards : null;
      if (!Array.isArray(incoming)) throw new Error('File harus berisi daftar kartu JSON.');
      const parsed = validateStudyCards(incoming).map((card) => ({ ...card, id: id() }));
      const next = [...cards, ...parsed]; validateStudyCards(next); setCards(next); setMessage(`${parsed.length} kartu diimpor.`);
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'File kartu tidak valid.'); }
    finally { if (fileRef.current) fileRef.current.value = ''; }
  };
  const startStudy = () => { setMode('study'); setStudyIndex(0); setShowAnswer(false); setRemembered([]); setError(''); };
  const startQuiz = () => {
    try { setQuiz(createQuizRound(cards)); setQuizIndex(0); setQuizAnswer(''); setQuizScore(0); setMode('quiz'); setError(''); }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Kuis belum bisa dimulai.'); }
  };
  const answerQuiz = (answer: string) => { if (quizAnswer || !currentQuiz) return; setQuizAnswer(answer); if (answer === currentQuiz.answer) setQuizScore((score) => score + 1); };
  const nextQuestion = () => { setQuizAnswer(''); setQuizIndex((index) => index + 1); };

  return <section className="mx-auto max-w-5xl space-y-5">
    <header className="rounded-2xl bg-gradient-to-r from-indigo-950 to-blue-800 p-5 text-white shadow-sm sm:p-7"><div className="flex items-start gap-3"><BookOpenCheck className="mt-1 shrink-0" size={28}/><div><h1 className="text-2xl font-bold">Kartu Belajar & Kuis</h1><p className="mt-1 max-w-2xl text-sm leading-6 text-blue-100">Buat kartu pertanyaan dan jawaban, lalu belajar dengan kartu balik atau uji ingatan lewat kuis pilihan ganda.</p><p className="mt-3 text-xs text-blue-200">Tersimpan hanya di browser ini · tidak perlu akun atau API key</p></div></div></header>
    {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
    {message && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{message}</p>}

    <nav className="flex flex-wrap gap-2" aria-label="Mode kartu belajar">
      <button type="button" aria-pressed={mode === 'manage'} onClick={() => setMode('manage')} className={mode === 'manage' ? primary : secondary}>Kelola kartu ({savedCount})</button>
      <button type="button" disabled={!cards.length} aria-pressed={mode === 'study'} onClick={startStudy} className={mode === 'study' ? primary : secondary}>Belajar</button>
      <button type="button" disabled={cards.length < 2} aria-pressed={mode === 'quiz'} onClick={startQuiz} className={mode === 'quiz' ? primary : secondary}>Mulai kuis</button>
    </nav>

    {mode === 'manage' && <div className="grid gap-4 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
      <div className="space-y-4">
        <form onSubmit={saveCard} className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <div><h2 className="font-semibold">{editingId ? 'Ubah kartu' : 'Buat kartu baru'}</h2><p className="mt-1 text-xs leading-5 text-slate-500">Tulis satu pertanyaan di depan dan jawaban ringkas di belakang.</p></div>
          <label className="block text-sm font-medium text-slate-700">Pertanyaan<textarea required maxLength={2000} rows={3} value={front} onChange={(event) => setFront(event.target.value)} placeholder="Contoh: Apa fungsi utama fotosintesis?" className={input}/></label>
          <label className="block text-sm font-medium text-slate-700">Jawaban<textarea required maxLength={2000} rows={3} value={back} onChange={(event) => setBack(event.target.value)} placeholder="Contoh: Mengubah energi cahaya menjadi energi kimia." className={input}/></label>
          <div className="flex flex-wrap gap-2"><button type="submit" className={primary}><Plus size={16}/>{editingId ? 'Simpan perubahan' : 'Tambah kartu'}</button>{editingId && <button type="button" onClick={() => { setEditingId(''); setFront(''); setBack(''); }} className={secondary}>Batal</button>}</div>
        </form>
        <details className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"><summary className="cursor-pointer font-semibold text-slate-800">Tambah banyak kartu sekaligus</summary><div className="mt-3 space-y-3"><p className="text-xs leading-5 text-slate-600">Satu kartu per baris. Pisahkan pertanyaan dan jawaban dengan tanda <code>|</code> atau tekan Tab.</p><textarea value={bulkText} onChange={(event) => setBulkText(event.target.value)} rows={5} placeholder={'Apa ibu kota Indonesia? | Jakarta\n2 + 2 = ? | 4'} className={`${input} font-mono`}/><button type="button" onClick={importBulk} className={secondary}><Plus size={15}/>Tambahkan semua baris</button></div></details>
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"><h2 className="font-semibold">Contoh dan cadangan</h2><div className="mt-3 flex flex-wrap gap-2"><button type="button" onClick={() => { const additions = samples.map((card) => ({ ...card, id: id() })); try { const next = [...cards, ...additions]; validateStudyCards(next); setCards(next); setMessage('5 kartu contoh fotosintesis ditambahkan.'); } catch (reason) { setError(reason instanceof Error ? reason.message : 'Kartu contoh tidak dapat ditambahkan.'); } }} className={secondary}>Tambah 5 contoh biologi</button><button type="button" disabled={!cards.length} onClick={() => downloadJson(cards)} className={secondary}><Download size={15}/>Ekspor JSON</button><button type="button" onClick={() => fileRef.current?.click()} className={secondary}><FileUp size={15}/>Impor JSON</button><input ref={fileRef} className="sr-only" type="file" accept="application/json,.json" onChange={(event) => void importJson(event.target.files?.[0])}/></div><p className="mt-2 text-xs leading-5 text-slate-500">Contoh ditambahkan tanpa menghapus kartu lama. Ekspor JSON untuk memindahkan kartu ke browser atau perangkat lain.</p></section>
      </div>
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"><div className="flex items-center justify-between gap-2"><div><h2 className="font-semibold">Isi dek kartu</h2><p className="mt-1 text-xs text-slate-500">{cards.length} dari 500 kartu</p></div>{cards.length > 0 && <button type="button" onClick={() => { if (window.confirm('Hapus semua kartu dari browser ini?')) { setCards([]); setMessage('Semua kartu dihapus.'); } }} className="inline-flex items-center gap-1 text-xs font-medium text-rose-700 hover:underline"><Trash2 size={14}/>Hapus semua</button>}</div>
        {cards.length ? <ul className="mt-4 space-y-2">{cards.map((card, index) => <li key={card.id} className="rounded-xl border border-slate-200 bg-slate-50 p-3"><div className="flex items-start justify-between gap-3"><div className="min-w-0"><p className="text-[11px] font-semibold text-indigo-700">Kartu {index + 1} · Pertanyaan</p><p className="mt-1 whitespace-pre-wrap break-words text-sm font-medium text-slate-800">{card.front}</p><p className="mt-2 whitespace-pre-wrap break-words text-xs leading-5 text-slate-600">{card.back}</p></div><div className="flex shrink-0"><button type="button" aria-label={`Ubah kartu ${index + 1}`} onClick={() => editCard(card)} className="rounded-lg p-2 text-slate-600 hover:bg-white"><Pencil size={15}/></button><button type="button" aria-label={`Hapus kartu ${index + 1}`} onClick={() => deleteCard(card.id)} className="rounded-lg p-2 text-rose-700 hover:bg-white"><Trash2 size={15}/></button></div></div></li>)}</ul> : <div className="mt-4 rounded-xl border border-dashed border-slate-300 p-6 text-center"><p className="font-medium text-slate-700">Dek masih kosong</p><p className="mt-1 text-sm text-slate-500">Buat kartu, masukkan beberapa baris sekaligus, atau muat contoh biologi untuk mencoba.</p></div>}
      </section>
    </div>}

    {mode === 'study' && current && <section className="mx-auto max-w-3xl space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6"><div className="flex flex-wrap items-center justify-between gap-2"><div><h2 className="text-lg font-semibold">Mode belajar</h2><p className="text-sm text-slate-500">Kartu {studyIndex + 1} dari {cards.length} · sudah ingat {remembered.length}</p></div><button type="button" className={secondary} onClick={() => { setStudyIndex(Math.floor(Math.random() * cards.length)); setShowAnswer(false); }}><Shuffle size={15}/>Acak kartu</button></div><div className="min-h-64 rounded-2xl bg-gradient-to-br from-indigo-50 to-blue-50 p-6 sm:p-10"><p className="text-xs font-bold uppercase tracking-wide text-indigo-700">{showAnswer ? 'Jawaban' : 'Pertanyaan'}</p><p className="mt-4 whitespace-pre-wrap break-words text-xl font-semibold leading-8 text-slate-900">{showAnswer ? current.back : current.front}</p>{!showAnswer && <button type="button" onClick={() => setShowAnswer(true)} className={`${primary} mt-7`}>Tampilkan jawaban</button>}</div><div className="flex flex-wrap justify-between gap-2"><button type="button" className={secondary} onClick={() => { setStudyIndex((index) => (index - 1 + cards.length) % cards.length); setShowAnswer(false); }}>Kartu sebelumnya</button>{showAnswer && <div className="flex flex-wrap gap-2"><button type="button" className={secondary} onClick={() => { setRemembered((items) => items.filter((item) => item !== current.id)); setStudyIndex((index) => (index + 1) % cards.length); setShowAnswer(false); }}>Belum ingat</button><button type="button" className={primary} onClick={() => { setRemembered((items) => items.includes(current.id) ? items : [...items, current.id]); setStudyIndex((index) => (index + 1) % cards.length); setShowAnswer(false); }}><Check size={15}/>Saya ingat</button></div>}</div></section>}

    {mode === 'quiz' && currentQuiz && <section className="mx-auto max-w-3xl space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6"><div><h2 className="text-lg font-semibold">Kuis pilihan ganda</h2><p className="text-sm text-slate-500">Soal {quizIndex + 1} dari {quiz.length} · skor {quizScore}</p></div><div className="rounded-xl bg-indigo-50 p-5"><p className="text-xs font-bold uppercase tracking-wide text-indigo-700">Pertanyaan</p><p className="mt-2 whitespace-pre-wrap text-lg font-semibold leading-7 text-slate-900">{currentQuiz.question}</p></div><div className="grid gap-2 sm:grid-cols-2">{currentQuiz.options.map((option) => { const isCorrect = option === currentQuiz.answer; const selected = quizAnswer === option; const style = quizAnswer ? isCorrect ? 'border-emerald-500 bg-emerald-50 text-emerald-900' : selected ? 'border-rose-400 bg-rose-50 text-rose-900' : 'border-slate-200 bg-white text-slate-600' : 'border-slate-200 bg-white text-slate-800 hover:border-indigo-400 hover:bg-indigo-50'; return <button key={option} type="button" disabled={Boolean(quizAnswer)} onClick={() => answerQuiz(option)} className={`rounded-xl border p-4 text-left text-sm font-medium ${style}`}>{option}{quizAnswer && isCorrect && <Check size={16} className="ml-2 inline"/>}{quizAnswer && selected && !isCorrect && <X size={16} className="ml-2 inline"/>}</button>; })}</div>{quizAnswer && <div role="status" className={`rounded-lg p-3 text-sm ${quizAnswer === currentQuiz.answer ? 'bg-emerald-50 text-emerald-900' : 'bg-rose-50 text-rose-900'}`}>{quizAnswer === currentQuiz.answer ? 'Benar! Bagus.' : `Belum tepat. Jawaban yang benar: ${currentQuiz.answer}`}</div>}{quizAnswer && <button type="button" className={primary} onClick={nextQuestion}>{quizIndex + 1 === quiz.length ? 'Lihat hasil akhir' : 'Soal berikutnya'}<span aria-hidden="true">→</span></button>}</section>}
    {mode === 'quiz' && quiz.length > 0 && !currentQuiz && <section className="mx-auto max-w-3xl rounded-2xl bg-indigo-50 p-6 text-center"><h2 className="text-xl font-bold text-indigo-950">Kuis selesai!</h2><p className="mt-2 text-slate-700">Jawaban benar: <strong>{quizScore} dari {quiz.length}</strong></p><button type="button" className={`${primary} mt-4`} onClick={startQuiz}>Coba kuis lagi</button></section>}
  </section>;
}
