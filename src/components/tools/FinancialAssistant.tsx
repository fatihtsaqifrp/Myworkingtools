import { useRef, useState } from 'react';
import { AlertTriangle, Bot, LoaderCircle, Send, Sparkles } from 'lucide-react';

const KEY = 'fwt_gemini_studio_api_key';
type Props = { book: 'personal' | 'business'; context: unknown };
const prompts = [
  { title: 'Audit arus kas & kebocoran anggaran', prompt: 'Audit arus kas periode ini. Urutkan kategori pengeluaran terbesar, cari pola yang patut ditinjau, dan beri 3 opsi efisiensi yang realistis. Pisahkan fakta dari saran.' },
  { title: 'Strategi pelunasan utang', prompt: 'Bandingkan strategi snowball dan avalanche berdasarkan data utang yang tersedia. Jika bunga tidak tercatat, jangan mengarangnya: jelaskan data yang kurang dan berikan simulasi urutan hanya berdasarkan saldo.' },
  { title: 'Kesehatan keuangan & tabungan', prompt: 'Analisis kondisi keuangan dari data yang ada. Hitung rasio tabungan hanya bila datanya memadai, jelaskan keterbatasan dana darurat karena catatan saldo bisa tidak lengkap, dan beri saran edukatif yang hati-hati.' },
  { title: 'Ringkasan eksekutif laba-rugi & jurnal', prompt: 'Buat ringkasan eksekutif periode ini untuk buku perusahaan. Rangkum pendapatan, beban utama, kas, aset, kewajiban dan kualitas data. Tandai bahwa buku ini berbasis kas bila relevan; jangan mengklaim laporan akrual atau pajak.' },
];
function explain(error: unknown) { const message = error instanceof Error ? error.message : String(error); if (/429|RESOURCE_EXHAUSTED/.test(message)) return 'Kuota Gemini tercapai (429). Coba lagi nanti atau ganti API key.'; if (/403/.test(message)) return 'Akses ditolak (403). Periksa API key atau izin Gemini.'; if (/400/.test(message)) return 'Permintaan ditolak (400). Coba kurangi data atau sederhanakan pertanyaan.'; if (/404/.test(message)) return 'Model tidak tersedia untuk API key ini (404). Periksa akses model di Google AI Studio.'; return message; }

export function FinancialAssistant({ book, context }: Props) {
  const [apiKey, setApiKey] = useState(() => localStorage.getItem(KEY) ?? '');
  const [draftKey, setDraftKey] = useState(() => localStorage.getItem(KEY) ?? '');
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const abort = useRef<AbortController | null>(null);
  const analyze = async (prompt: string) => {
    if (!apiKey.trim()) { setError('Tambahkan dan simpan API key untuk menjalankan analisis.'); return; }
    setBusy(true); setError(''); setAnswer(''); const controller = new AbortController(); abort.current = controller;
    try {
      const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey.trim())}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: controller.signal, body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: `Kamu adalah asisten edukasi pencatatan keuangan. Analisis ringkasan buku ${book === 'personal' ? 'pribadi' : 'perusahaan'} berikut. Jangan mengarang data yang tidak ada, hitung hanya rasio yang bisa didukung data, bedakan temuan dan saran, dan gunakan Bahasa Indonesia yang jelas. Jangan menyarankan produk investasi tertentu.\n\nTUGAS: ${prompt}\n\nDATA BUKU AKTIF:\n${JSON.stringify(context)}` }] }], generationConfig: { temperature: .3 } }) });
      const payload = await response.json() as { candidates?: { content?: { parts?: { text?: string }[] } }[]; error?: { message?: string } };
      if (!response.ok) throw new Error(`${response.status} ${payload.error?.message ?? ''}`);
      const text = payload.candidates?.[0]?.content?.parts?.map((part) => part.text ?? '').join('').trim(); if (!text) throw new Error('Gemini belum mengembalikan analisis.'); setAnswer(text);
    } catch (err) { if (!(err instanceof Error && err.name === 'AbortError')) setError(explain(err)); }
    finally { abort.current = null; setBusy(false); }
  };
  const saveKey = () => { const value = draftKey.trim(); if (value) { localStorage.setItem(KEY, value); setApiKey(value); setError(''); } };
  const deleteKey = () => { localStorage.removeItem(KEY); setApiKey(''); setDraftKey(''); };
  return <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
    <header className="flex items-start gap-3"><span className="rounded-xl bg-violet-100 p-2.5 text-violet-700"><Bot size={19}/></span><div><h2 className="font-semibold text-slate-900">AI Analisis & Prompt Keuangan</h2><p className="mt-1 text-xs leading-5 text-slate-500">Analisis buku {book === 'personal' ? 'pribadi' : 'perusahaan'} aktif di browser. Konteks hanya berisi ringkasan dan tidak mengirim bon.</p></div></header>
    <div className="grid gap-2 sm:grid-cols-2">{prompts.filter((item) => book === 'business' || !item.title.startsWith('Ringkasan eksekutif')).map((item) => <button key={item.title} type="button" disabled={busy} onClick={() => void analyze(item.prompt)} className="rounded-xl border border-slate-200 p-3 text-left text-xs font-semibold text-slate-700 transition-all duration-200 hover:border-blue-300 hover:bg-blue-50 disabled:opacity-50"><span className="mb-1 flex items-center gap-1.5 text-blue-700"><Sparkles size={14}/>{item.title}</span><span className="font-normal text-slate-500">Jalankan analisis dari ringkasan buku ini</span></button>)}</div>
    <form onSubmit={(event) => { event.preventDefault(); void analyze(question); }} className="flex flex-col gap-2 sm:flex-row"><input value={question} onChange={(event) => setQuestion(event.target.value)} placeholder="Tanyakan sesuatu tentang keuanganmu…" className="min-w-0 flex-1 rounded-xl border border-slate-300 px-3 py-2.5 text-sm"/><button type="submit" disabled={busy || !question.trim()} className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition-all duration-200 disabled:opacity-50">{busy ? <LoaderCircle size={15} className="animate-spin"/> : <Send size={15}/>} {busy ? 'Menganalisis…' : 'Tanya'}</button></form>
    {busy && <div role="status" className="animate-pulse space-y-2 rounded-xl border border-slate-200 p-4"><div className="h-3 w-1/3 rounded bg-slate-200"/><div className="h-3 w-full rounded bg-slate-200"/><div className="h-3 w-5/6 rounded bg-slate-200"/><button type="button" onClick={() => abort.current?.abort()} className="text-xs font-semibold text-blue-700 underline">Batalkan analisis</button></div>}
    {error && <div role="alert" className="flex gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800"><AlertTriangle size={15} className="shrink-0"/>{error}</div>}
    {answer && <article className="whitespace-pre-wrap rounded-xl border border-blue-100 bg-blue-50/60 p-4 text-sm leading-6 text-slate-800">{answer}</article>}
    <details className="rounded-xl border border-slate-200 p-3"><summary className="cursor-pointer text-xs font-semibold text-slate-700">Pengaturan API key BYOK</summary><div className="mt-3 space-y-2"><p className="text-[11px] leading-5 text-slate-500">Menggunakan key yang sama dengan AI Research Studio (`fwt_gemini_studio_api_key`). Key dan konteks transaksi dapat diproses oleh Google Gemini saat analisis diminta.</p><div className="flex flex-col gap-2 sm:flex-row"><input type="password" autoComplete="off" value={draftKey} onChange={(event) => setDraftKey(event.target.value)} placeholder={apiKey ? 'API key tersimpan (tempel untuk mengganti)' : 'Tempel API key Gemini'} className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2 text-xs"/><button type="button" onClick={saveKey} disabled={!draftKey.trim()} className="rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50">Simpan key</button>{apiKey && <button type="button" onClick={deleteKey} className="rounded-lg border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-700">Hapus</button>}</div><a href="https://aistudio.google.com/app/apikey" target="_blank" rel="noreferrer" className="text-[11px] font-semibold text-blue-700 underline">Google AI Studio</a></div></details>
    <p className="text-[10px] leading-4 text-slate-500">Analisis bersifat edukatif, dapat keliru, dan bukan nasihat keuangan profesional. Periksa angka terhadap catatan asli sebelum mengambil keputusan.</p>
  </section>;
}
