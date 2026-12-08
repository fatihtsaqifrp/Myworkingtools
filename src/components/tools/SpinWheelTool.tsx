import { useMemo, useState } from 'react';
import { CircleDot, RotateCcw, Shuffle } from 'lucide-react';
import { randomIndex } from '../../utils/study-cards.mjs';

const starterChoices = ['Nasi goreng', 'Mie ayam', 'Bakso', 'Sate', 'Soto', 'Gado-gado'];
const colors = ['#2563eb', '#7c3aed', '#db2777', '#ea580c', '#ca8a04', '#16a34a', '#0891b2', '#4f46e5', '#be123c', '#0f766e', '#9333ea', '#b45309', '#15803d', '#0369a1', '#c026d3', '#475569'];
const point = (angle: number, radius: number) => ({ x: 100 + radius * Math.cos(angle * Math.PI / 180), y: 100 + radius * Math.sin(angle * Math.PI / 180) });

function wedgePath(start: number, end: number) {
  const from = point(start, 94); const to = point(end, 94); const largeArc = end - start > 180 ? 1 : 0;
  return `M 100 100 L ${from.x} ${from.y} A 94 94 0 ${largeArc} 1 ${to.x} ${to.y} Z`;
}

export function SpinWheelTool() {
  const [text, setText] = useState(starterChoices.join('\n'));
  const [rotation, setRotation] = useState(0); const [spinning, setSpinning] = useState(false);
  const [winner, setWinner] = useState(''); const [error, setError] = useState('');
  const choices = useMemo(() => text.split(/\r?\n/).map((choice) => choice.trim()).filter(Boolean), [text]);
  const segment = 360 / choices.length;

  const spin = () => {
    setError(''); setWinner('');
    if (choices.length < 2) { setError('Masukkan minimal dua pilihan, satu pilihan per baris.'); return; }
    if (choices.length > 16) { setError('Maksimal 16 pilihan agar tulisan di roda tetap terbaca.'); return; }
    if (choices.some((choice) => choice.length > 40)) { setError('Setiap pilihan maksimal 40 karakter.'); return; }
    const selected = randomIndex(choices.length); const center = -90 + (selected + 0.5) * segment;
    const targetModulo = ((-90 - center) % 360 + 360) % 360;
    const extra = ((targetModulo - (rotation % 360)) % 360 + 360) % 360;
    setWinner(choices[selected]); setSpinning(true); setRotation(rotation + 360 * 6 + extra);
  };
  const onSpinEnd = (event: React.TransitionEvent<SVGSVGElement>) => { if (event.propertyName !== 'transform') return; setSpinning(false); };
  const reset = () => { setText(starterChoices.join('\n')); setWinner(''); setError(''); setSpinning(false); setRotation(0); };

  return <section className="mx-auto max-w-5xl space-y-5">
    <header className="rounded-2xl bg-gradient-to-r from-violet-950 to-fuchsia-800 p-5 text-white shadow-sm sm:p-7"><div className="flex items-start gap-3"><CircleDot className="mt-1 shrink-0" size={28}/><div><h1 className="text-2xl font-bold">Spin Wheel · Roda Pilihan</h1><p className="mt-1 max-w-2xl text-sm leading-6 text-fuchsia-100">Masukkan nama atau pilihan, putar rodanya, dan biarkan roda memilih satu secara acak. Cocok untuk undian kelas, menentukan giliran, atau memilih menu.</p><p className="mt-3 text-xs text-fuchsia-200">Semua pilihan diproses di browser · tidak diunggah</p></div></div></header>
    {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
      <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"><div><h2 className="font-semibold">Daftar pilihan</h2><p className="mt-1 text-sm leading-5 text-slate-500">Tulis satu pilihan per baris. Pilihan yang sama lebih dari sekali mendapat peluang tambahan.</p></div><label htmlFor="spin-wheel-choices" className="sr-only">Pilihan roda, satu per baris</label><textarea id="spin-wheel-choices" value={text} disabled={spinning} onChange={(event) => setText(event.target.value)} rows={10} maxLength={1000} className="block w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm leading-6 text-slate-900 focus:border-violet-500 focus:ring-2 focus:ring-violet-100 disabled:bg-slate-100"/><p className="text-xs text-slate-500">{choices.length} pilihan · perlu 2–16 · maksimal 40 karakter per pilihan</p><div className="flex flex-wrap gap-2"><button type="button" disabled={spinning} onClick={spin} className="inline-flex items-center gap-2 rounded-lg bg-violet-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-violet-800 disabled:opacity-50"><Shuffle size={16}/>{spinning ? 'Roda sedang berputar…' : 'Putar roda'}</button><button type="button" disabled={spinning} onClick={reset} className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"><RotateCcw size={15}/>Muat ulang contoh</button></div></section>
      <section className="flex flex-col items-center rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6"><div className="relative w-full max-w-[420px] p-2"><span aria-hidden="true" className="absolute left-1/2 top-0 z-10 -translate-x-1/2 text-3xl leading-none text-slate-900 drop-shadow">▼</span><svg viewBox="0 0 200 200" role="img" aria-label={choices.length ? `Roda dengan ${choices.length} pilihan` : 'Roda pilihan kosong'} className="aspect-square w-full drop-shadow-sm" style={{ transform: `rotate(${rotation}deg)`, transition: spinning ? 'transform 5.2s cubic-bezier(.12,.72,.12,1)' : 'none' }} onTransitionEnd={onSpinEnd}>{choices.length >= 2 && choices.slice(0, 16).map((choice, index) => { const start = -90 + index * segment; const center = start + segment / 2; const readable = center > 90 && center < 270 ? center + 180 : center; return <g key={`${index}-${choice}`}><path d={wedgePath(start, start + segment)} fill={colors[index % colors.length]} stroke="white" strokeWidth="1.2"/><text x="100" y="100" textAnchor="middle" dominantBaseline="middle" transform={`rotate(${readable} 100 100) translate(0 -66)`} fill="white" fontSize={Math.max(3.5, Math.min(7, 68 / Math.max(choice.length, 8)))} fontWeight="700">{choice.length > 18 ? `${choice.slice(0, 17)}…` : choice}</text></g>; })}<circle cx="100" cy="100" r="10" fill="white" stroke="#312e81" strokeWidth="2"/></svg></div>
        <div className="mt-3 min-h-20 w-full rounded-xl bg-violet-50 p-4 text-center" aria-live="polite">{spinning ? <p className="font-medium text-violet-900">Roda sedang memilih…</p> : winner ? <><p className="text-xs font-semibold uppercase tracking-wide text-violet-700">Hasil pilihan</p><p className="mt-1 break-words text-2xl font-bold text-violet-950">{winner}</p></> : <p className="text-sm text-violet-900">Hasil putaran akan tampil di sini.</p>}</div>
        <ul className="mt-3 grid w-full grid-cols-2 gap-x-3 gap-y-1 text-xs text-slate-600 sm:grid-cols-3">{choices.slice(0, 16).map((choice, index) => <li key={`${index}-${choice}`} className="flex min-w-0 items-center gap-2"><span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: colors[index % colors.length] }}/><span className="truncate">{choice}</span></li>)}</ul>
      </section>
    </div>
  </section>;
}
