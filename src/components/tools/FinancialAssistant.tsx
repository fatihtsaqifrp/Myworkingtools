import { useRef, useState } from 'react';
import { AlertTriangle, Bot, LoaderCircle, Send, Sparkles } from 'lucide-react';

type Props = { book: 'personal' | 'business'; context: unknown };
const prompts = [
  { title: 'Audit arus kas & kebocoran anggaran', prompt: 'Audit arus kas periode ini. Urutkan kategori pengeluaran terbesar, cari pola yang patut ditinjau, dan beri 3 opsi efisiensi yang realistis. Pisahkan fakta dari saran.' },
  { title: 'Strategi pelunasan utang', prompt: 'Bandingkan strategi snowball dan avalanche berdasarkan data utang yang tersedia. Jika bunga tidak tercatat, jangan mengarangnya: jelaskan data yang kurang dan berikan simulasi urutan hanya berdasarkan saldo.' },
  { title: 'Kesehatan keuangan & tabungan', prompt: 'Analisis kondisi keuangan dari data yang ada. Hitung rasio tabungan hanya bila datanya memadai, jelaskan keterbatasan dana darurat karena catatan saldo bisa tidak lengkap, dan beri saran edukatif yang hati-hati.' },
  { title: 'Ringkasan eksekutif laba-rugi & jurnal', prompt: 'Buat ringkasan eksekutif periode ini untuk buku perusahaan. Rangkum pendapatan, beban utama, kas, aset, kewajiban dan kualitas data. Tandai bahwa buku ini berbasis kas bila relevan; jangan mengklaim laporan akrual atau pajak.' },
];
function explain(error: unknown) { const message = error instanceof Error ? error.message : String(error); if (/429|RESOURCE_EXHAUSTED/.test(message)) return 'Batas permintaan AI tercapai. Coba lagi nanti.'; if (/403/.test(message)) return 'Server tidak memiliki akses ke Gemini. Admin perlu memeriksa environment.'; if (/400/.test(message)) return 'Permintaan ditolak. Coba sederhanakan pertanyaan.'; if (/404/.test(message)) return 'Model Gemini yang dikonfigurasi tidak tersedia di server.'; return message; }
async function readApiResponse(response: Response) {
  const raw = await response.text();
  let payload: { text?: string; error?: string };
  try { payload = JSON.parse(raw) as typeof payload; }
  catch { throw new Error(`Server mengirim halaman HTML, bukan respons API (HTTP ${response.status}). Pastikan server terbaru aktif; untuk lokal, jalankan backend di port 10000.`); }
  if (!response.ok) throw new Error(`${response.status} ${payload.error ?? 'Analisis gagal.'}`.trim());
  return payload;
}

export function FinancialAssistant({ book, context }: Props) {
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const abort = useRef<AbortController | null>(null);
  const analyze = async (prompt: string) => {
    setBusy(true); setError(''); setAnswer(''); const controller = new AbortController(); abort.current = controller;
    try {
      const response = await fetch('/api/ai/finance', { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: controller.signal, body: JSON.stringify({ prompt: `Kamu adalah asisten edukasi pencatatan keuangan. Analisis ringkasan buku ${book === 'personal' ? 'pribadi' : 'perusahaan'} berikut. Jangan mengarang data yang tidak ada, hitung hanya rasio yang bisa didukung data, bedakan temuan dan saran, gunakan Bahasa Indonesia yang jelas, dan jangan menyarankan produk investasi tertentu.\n\nTUGAS: ${prompt}`, context: JSON.stringify(context) }) });
      const payload = await readApiResponse(response);
      if (!payload.text) throw new Error('Gemini belum mengembalikan analisis.'); setAnswer(payload.text);
    } catch (err) { if (!(err instanceof Error && err.name === 'AbortError')) setError(explain(err)); }
    finally { abort.current = null; setBusy(false); }
  };
  return <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
    <header className="flex items-start gap-3"><span className="rounded-xl bg-violet-100 p-2.5 text-violet-700"><Bot size={19}/></span><div><h2 className="font-semibold text-slate-900">AI Analisis & Prompt Keuangan</h2><p className="mt-1 text-xs leading-5 text-slate-500">Analisis buku {book === 'personal' ? 'pribadi' : 'perusahaan'} aktif di browser. Konteks hanya berisi ringkasan dan tidak mengirim bon.</p></div></header>
    <div className="grid gap-2 sm:grid-cols-2">{prompts.filter((item) => book === 'business' || !item.title.startsWith('Ringkasan eksekutif')).map((item) => <button key={item.title} type="button" disabled={busy} onClick={() => void analyze(item.prompt)} className="rounded-xl border border-slate-200 p-3 text-left text-xs font-semibold text-slate-700 transition-all duration-200 hover:border-blue-300 hover:bg-blue-50 disabled:opacity-50"><span className="mb-1 flex items-center gap-1.5 text-blue-700"><Sparkles size={14}/>{item.title}</span><span className="font-normal text-slate-500">Jalankan analisis dari ringkasan buku ini</span></button>)}</div>
    <form onSubmit={(event) => { event.preventDefault(); void analyze(question); }} className="flex flex-col gap-2 sm:flex-row"><input value={question} onChange={(event) => setQuestion(event.target.value)} placeholder="Tanyakan sesuatu tentang keuanganmu…" className="min-w-0 flex-1 rounded-xl border border-slate-300 px-3 py-2.5 text-sm"/><button type="submit" disabled={busy || !question.trim()} className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition-all duration-200 disabled:opacity-50">{busy ? <LoaderCircle size={15} className="animate-spin"/> : <Send size={15}/>} {busy ? 'Menganalisis…' : 'Tanya'}</button></form>
    {busy && <div role="status" className="animate-pulse space-y-2 rounded-xl border border-slate-200 p-4"><div className="h-3 w-1/3 rounded bg-slate-200"/><div className="h-3 w-full rounded bg-slate-200"/><div className="h-3 w-5/6 rounded bg-slate-200"/><button type="button" onClick={() => abort.current?.abort()} className="text-xs font-semibold text-blue-700 underline">Batalkan analisis</button></div>}
    {error && <div role="alert" className="flex gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800"><AlertTriangle size={15} className="shrink-0"/>{error}</div>}
    {answer && <article className="whitespace-pre-wrap rounded-xl border border-blue-100 bg-blue-50/60 p-4 text-sm leading-6 text-slate-800">{answer}</article>}
    <p className="rounded-xl bg-slate-50 p-3 text-[11px] leading-5 text-slate-500">AI memakai Gemini yang dikonfigurasi admin di environment server. Ringkasan buku aktif dikirim ke server saat analisis diminta. Jangan masukkan data sensitif yang tidak diperlukan.</p>
    <p className="text-[10px] leading-4 text-slate-500">Analisis bersifat edukatif, dapat keliru, dan bukan nasihat keuangan profesional. Periksa angka terhadap catatan asli sebelum mengambil keputusan.</p>
  </section>;
}
