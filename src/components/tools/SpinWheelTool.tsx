import { useMemo, useState } from 'react';
import { Check, CircleDot, RotateCcw, Shuffle, Trash2 } from 'lucide-react';
import { randomIndex } from '../../utils/study-cards.mjs';

const starterChoices = ['Nasi goreng', 'Mie ayam', 'Bakso', 'Sate', 'Soto', 'Gado-gado'];
const colors = ['#2563eb', '#7c3aed', '#db2777', '#ea580c', '#ca8a04', '#16a34a', '#0891b2', '#4f46e5', '#be123c', '#0f766e', '#9333ea', '#b45309', '#15803d', '#0369a1', '#c026d3', '#475569'];
const point = (angle: number, radius: number) => ({ x: 100 + radius * Math.cos(angle * Math.PI / 180), y: 100 + radius * Math.sin(angle * Math.PI / 180) });

function wedgePath(start: number, end: number) {
  const from = point(start, 96); const to = point(end, 96); const largeArc = end - start > 180 ? 1 : 0;
  return `M 100 100 L ${from.x} ${from.y} A 96 96 0 ${largeArc} 1 ${to.x} ${to.y} Z`;
}

export function SpinWheelTool() {
  const [text, setText] = useState(starterChoices.join('\n'));
  const [rotation, setRotation] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [winner, setWinner] = useState('');
  const [error, setError] = useState('');
  const [removeWinner, setRemoveWinner] = useState(true);
  const choices = useMemo(() => text.split(/\r?\n/).map((choice) => choice.trim()).filter(Boolean), [text]);
  const segment = 360 / choices.length;

  const spin = () => {
    setError(''); setWinner('');
    if (choices.length < 2) { setError('Masukkan minimal dua pilihan, satu pilihan per baris.'); return; }
    if (choices.length > 16) { setError('Maksimal 16 pilihan agar roda tetap terbaca.'); return; }
    if (choices.some((choice) => choice.length > 40)) { setError('Setiap pilihan maksimal 40 karakter.'); return; }
    const selected = randomIndex(choices.length);
    const center = -90 + (selected + 0.5) * segment;
    const targetModulo = ((-90 - center) % 360 + 360) % 360;
    const extra = ((targetModulo - (rotation % 360)) % 360 + 360) % 360;
    setWinner(choices[selected]); setSpinning(true); setRotation(rotation + 360 * 6 + extra);
  };

  const onSpinEnd = (event: React.TransitionEvent<SVGSVGElement>) => {
    if (event.propertyName !== 'transform' || !spinning) return;
    setSpinning(false);
    if (removeWinner && winner) {
      setText((current) => {
        const rows = current.split(/\r?\n/);
        const selectedRow = rows.findIndex((choice) => choice.trim() === winner);
        if (selectedRow >= 0) rows.splice(selectedRow, 1);
        return rows.join('\n');
      });
    }
  };

  const reset = () => { setText(starterChoices.join('\n')); setWinner(''); setError(''); setSpinning(false); setRotation(0); };
  const changeChoices = (value: string) => { setText(value); setWinner(''); setError(''); };

  return <section className="mx-auto max-w-6xl space-y-5">
    <header className="flex items-center gap-4 rounded-2xl border border-violet-100 bg-white/90 p-4 shadow-sm sm:p-5">
      <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-violet-100 text-violet-700"><CircleDot size={25}/></span>
      <div className="min-w-0"><h1 className="text-xl font-bold text-slate-900 sm:text-2xl">Spin Wheel <span className="font-medium text-slate-500">· Roda pilihan</span></h1><p className="mt-1 text-sm text-slate-600">Masukkan nama, menu, atau giliran. Putar roda dan lihat siapa yang terpilih.</p><p className="mt-1.5 text-[11px] text-slate-500">Pilihan diproses langsung di browser dan tidak diunggah.</p></div>
    </header>

    {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}

    <div className="grid items-start gap-5 lg:grid-cols-[minmax(290px,0.78fr)_minmax(0,1.22fr)]">
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="flex items-start justify-between gap-3"><div><h2 className="font-semibold text-slate-900">Pilihan</h2><p className="mt-1 text-xs leading-5 text-slate-500">Satu pilihan per baris. Baris yang sama berulang punya peluang lebih besar.</p></div><span className="shrink-0 rounded-full bg-violet-50 px-2.5 py-1 text-xs font-semibold text-violet-800">{choices.length}/16</span></div>
        <label htmlFor="spin-wheel-choices" className="sr-only">Pilihan roda, satu per baris</label>
        <textarea id="spin-wheel-choices" value={text} disabled={spinning} onChange={(event) => changeChoices(event.target.value)} rows={9} maxLength={1000} placeholder={'Contoh:\nNasi goreng\nMie ayam\nBakso'} className="mt-4 block w-full resize-y rounded-xl border border-slate-300 bg-white px-3 py-3 text-sm leading-7 text-slate-900 outline-none transition focus:border-violet-500 focus:ring-4 focus:ring-violet-100 disabled:bg-slate-100"/>
        <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-slate-500"><span>{choices.length < 2 ? 'Tambahkan minimal 2 pilihan' : 'Siap diputar'}</span><span>Maks. 40 karakter/baris</span></div>
        <label className="mt-4 flex cursor-pointer items-start gap-2.5 rounded-xl border border-violet-100 bg-violet-50/70 p-3 text-xs leading-5 text-slate-700"><input type="checkbox" checked={removeWinner} disabled={spinning} onChange={(event) => setRemoveWinner(event.target.checked)} className="mt-0.5 h-4 w-4 accent-violet-700"/><span><strong className="block text-slate-900">Hapus hasil dari roda</strong><span className="text-slate-600">Pilihan terpilih dikeluarkan setelah roda berhenti, supaya putaran berikutnya memilih dari sisa pilihan.</span></span></label>
        <button type="button" disabled={spinning} onClick={reset} className="mt-3 inline-flex items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"><RotateCcw size={14}/>Muat contoh awal</button>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
        <div className="mb-3 flex items-center justify-between gap-3"><div><h2 className="font-semibold text-slate-900">Roda undian</h2><p className="mt-1 text-xs text-slate-500">Tekan tombol di tengah roda untuk mulai.</p></div><span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-600">{choices.length} tersisa</span></div>
        <div className="relative mx-auto aspect-square w-full max-w-[480px] p-5 sm:p-7">
          <span aria-hidden="true" className="absolute left-1/2 top-1 z-20 -translate-x-1/2 text-4xl leading-none text-slate-900 drop-shadow">▼</span>
          <svg viewBox="0 0 200 200" role="img" aria-label={choices.length ? `Roda dengan ${choices.length} pilihan` : 'Roda pilihan kosong'} className="h-full w-full overflow-visible drop-shadow-[0_8px_12px_rgba(15,23,42,0.18)]" style={{ transform: `rotate(${rotation}deg)`, transition: spinning ? 'transform 5.2s cubic-bezier(.12,.72,.12,1)' : 'none' }} onTransitionEnd={onSpinEnd}>
            <circle cx="100" cy="100" r="98" fill="white"/>
            {choices.length >= 2 && choices.slice(0, 16).map((choice, index) => {
              const start = -90 + index * segment; const end = start + segment; const center = start + segment / 2;
              const labelPoint = point(center, choices.length > 10 ? 61 : 59);
              const readableAngle = center > 90 && center < 270 ? center + 180 : center;
              const fontSize = choices.length > 12 ? 5.4 : choices.length > 8 ? 6.2 : 7.1;
              const label = choice.length > 17 ? `${choice.slice(0, 16)}…` : choice;
              return <g key={`${index}-${choice}`}><path d={wedgePath(start, end)} fill={colors[index % colors.length]} stroke="white" strokeWidth="1.6"/><text x={labelPoint.x} y={labelPoint.y} textAnchor="middle" dominantBaseline="middle" transform={`rotate(${readableAngle} ${labelPoint.x} ${labelPoint.y})`} fill="white" stroke="rgba(15,23,42,0.18)" strokeWidth="0.35" paintOrder="stroke" fontSize={fontSize} fontWeight="700"><title>{choice}</title>{label}</text></g>;
            })}
            {choices.length < 2 && <><circle cx="100" cy="100" r="96" fill="#f5f3ff" stroke="#ddd6fe" strokeWidth="1.5"/><text x="100" y="94" textAnchor="middle" fill="#6d28d9" fontSize="8" fontWeight="700">{choices.length === 1 ? 'TAMBAH PILIHAN' : 'ISI PILIHAN'}</text><text x="100" y="108" textAnchor="middle" fill="#64748b" fontSize="5">Minimal dua pilihan untuk memutar</text></>}
          </svg>
          {choices.length >= 2 && <button type="button" onClick={spin} disabled={spinning} aria-label="Putar roda" className="absolute left-1/2 top-1/2 z-10 grid h-[68px] w-[68px] -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-[5px] border-white bg-slate-950 text-white shadow-lg transition hover:scale-105 hover:bg-violet-950 disabled:cursor-wait disabled:opacity-90"><span className="text-xs font-black tracking-widest">{spinning ? '…' : 'PUTAR'}</span></button>}
        </div>

        <div className={`mt-2 min-h-24 rounded-2xl border p-4 text-center transition-colors ${winner && !spinning ? 'border-emerald-200 bg-emerald-50' : 'border-violet-100 bg-violet-50'}`} aria-live="polite">
          {spinning ? <><p className="text-xs font-semibold uppercase tracking-wider text-violet-700">Sedang mengundi</p><p className="mt-1 text-lg font-bold text-violet-950">Roda sedang berputar…</p></> : winner ? <><p className="inline-flex items-center justify-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-700"><Check size={14}/>Hasil pilihan</p><p className="mt-1 break-words text-2xl font-extrabold text-slate-900">{winner}</p>{removeWinner && <p className="mt-1 text-[11px] text-emerald-800">Pilihan ini sudah dihapus dari roda.</p>}</> : <><p className="text-xs font-semibold uppercase tracking-wider text-violet-700">Hasil putaran</p><p className="mt-1 text-sm text-violet-900">Tekan <strong>PUTAR</strong> untuk memilih satu.</p></>}
        </div>
        {!removeWinner && winner && !spinning && <button type="button" onClick={() => { setText((current) => { const rows = current.split(/\r?\n/); const index = rows.findIndex((choice) => choice.trim() === winner); if (index >= 0) rows.splice(index, 1); return rows.join('\n'); }); setWinner(''); }} className="mx-auto mt-3 inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50"><Trash2 size={14}/>Hapus hasil dari daftar</button>}
        <div className="mt-4 flex flex-wrap justify-center gap-2" aria-label="Warna pilihan pada roda">{choices.slice(0, 16).map((choice, index) => <span key={`${index}-${choice}`} className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] text-slate-600"><i className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: colors[index % colors.length] }}/><span className="max-w-36 truncate">{choice}</span></span>)}</div>
        <div className="mt-4 flex items-center justify-center gap-2 text-center text-[10px] text-slate-500"><Shuffle size={12}/>Setiap baris dihitung sebagai satu peluang; baris berulang menambah peluangnya.</div>
      </section>
    </div>
  </section>;
}
