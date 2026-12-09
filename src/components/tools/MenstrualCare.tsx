import { useEffect, useRef, useState } from 'react';
import { Clock3, Droplet, Heart, Sparkles, Trash2 } from 'lucide-react';
import { requestAi } from '../../utils/ai-request';
import { PAD_CHECK_INTERVAL, type MenstrualDailyFlow, type PadChange } from '../../utils/menstrual-daily.mjs';

const clockLabel = new Intl.DateTimeFormat('id-ID', { hour: '2-digit', minute: '2-digit' });
const hygieneSource = 'https://www.cdc.gov/hygiene/about/menstrual-hygiene.html';
const bleedingSource = 'https://www.cdc.gov/female-blood-disorders/about/heavy-menstrual-bleeding.html';
const painSource = 'https://www.nhs.uk/symptoms/period-pain/';
const linkStyle = 'font-medium underline underline-offset-2';

export function PadTracker({ date, today, changes, latest, onAdd, onRemove }: {
  date: string;
  today: boolean;
  changes: PadChange[];
  latest?: PadChange;
  onAdd: (change: PadChange) => string | undefined;
  onRemove: (time: string) => void;
}) {
  const [time, setTime] = useState('');
  const [error, setError] = useState('');
  const [now, setNow] = useState(Date.now);
  const ordered = [...changes].sort((a, b) => b.time.localeCompare(a.time));
  const last = ordered[0];
  const lastTime = latest ? Date.parse(latest.time) : NaN;

  useEffect(() => {
    if (!today || !latest) return;
    const update = () => setNow(Date.now());
    update();
    const timer = window.setInterval(update, 15_000);
    document.addEventListener('visibilitychange', update);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', update);
    };
  }, [today, latest]);

  const remaining = Math.ceil((lastTime + PAD_CHECK_INTERVAL - now) / 60_000);
  const showReminder = today && now - lastTime < 24 * 60 * 60 * 1000;
  const add = (full: boolean) => {
    const dateTime = time ? new Date(`${date}T${time}:00`) : new Date();
    if (!Number.isFinite(dateTime.getTime())) { setError('Isi tanggal dan jam ganti yang valid.'); return; }
    dateTime.setSeconds(0, 0);
    const reason = onAdd({ time: dateTime.toISOString(), full });
    setError(reason ?? '');
    if (!reason) {
      setTime('');
      setNow(Date.now());
    }
  };

  return <div className="space-y-3 rounded-2xl border border-rose-200 bg-white p-4">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="flex items-center gap-3">
        <span className="rounded-xl bg-rose-100 p-2.5 text-rose-700"><Droplet size={19} aria-hidden="true"/></span>
        <div><h3 className="text-sm font-semibold text-slate-900">Ganti pembalut</h3><p className="text-xs text-slate-600">Langsung tersimpan</p></div>
      </div>
      <div className="rounded-xl bg-rose-50 px-3 py-2 text-right text-rose-950" aria-live="polite">
        <span className="text-xl font-bold tabular-nums">{changes.length}</span><span className="ml-1 text-xs">kali ganti</span>
        {changes.some((change) => change.full) && <p className="text-xs">{changes.filter((change) => change.full).length} sudah penuh</p>}
      </div>
    </div>
    <div className="grid grid-cols-2 items-end gap-2 sm:flex sm:flex-wrap">
      <label className="col-span-2 min-w-28 flex-1 text-xs font-medium text-slate-700">{today ? 'Jam (opsional)' : 'Jam ganti'}
        <input type="time" aria-label="Jam ganti pembalut" value={time} onChange={(event) => { setTime(event.target.value); setError(''); }} className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-2 py-2 text-sm"/>
      </label>
      <button type="button" disabled={!date || (!today && !time)} onClick={() => add(false)} className="rounded-lg bg-rose-700 px-3 py-2.5 text-xs font-semibold text-white hover:bg-rose-800 disabled:opacity-50">Ganti rutin</button>
      <button type="button" disabled={!date || (!today && !time)} onClick={() => add(true)} className="rounded-lg border border-rose-300 px-3 py-2.5 text-xs font-semibold text-rose-900 hover:bg-rose-50 disabled:opacity-50">Ganti, sudah penuh</button>
    </div>
    {error && <p role="alert" className="text-xs text-rose-800">{error}</p>}
    {today && <p className="text-xs text-slate-600">Kolom jam kosong memakai waktu sekarang.</p>}
    {showReminder && <div className={`flex items-start gap-2 rounded-lg p-2.5 text-xs leading-5 ${remaining <= 0 ? 'bg-amber-100 text-amber-950' : 'bg-rose-50 text-rose-900'}`}>
      <Clock3 size={16} className="mt-0.5 shrink-0" aria-hidden="true"/>
      <p>{remaining <= 0 ? 'Sudah 3 jam atau lebih. Cek pembalutmu dan ganti jika masih dipakai.' : `Pengingat cek pembalut pukul ${clockLabel.format(lastTime + PAD_CHECK_INTERVAL)}. Ganti lebih cepat jika sudah penuh.`} <span className="block">Pengingat tampil di halaman ini.</span></p>
    </div>}
    {last && <details className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-700">
      <summary className="cursor-pointer font-medium">Riwayat ganti · Terakhir pukul {clockLabel.format(Date.parse(last.time))}</summary>
      <ul className="mt-2 max-h-40 divide-y divide-slate-200 overflow-auto">
        {ordered.map((change) => {
          const hour = clockLabel.format(Date.parse(change.time));
          return <li key={change.time} className="flex items-center justify-between gap-2 py-1.5">
            <span><span className="font-semibold tabular-nums">{hour}</span> · {change.full ? 'Sudah penuh' : 'Ganti rutin'}</span>
            <button type="button" onClick={() => onRemove(change.time)} aria-label={`Hapus catatan ganti pukul ${hour}`} className="rounded-lg p-1.5 text-rose-700 hover:bg-rose-100"><Trash2 size={14}/></button>
          </li>;
        })}
      </ul>
    </details>}
    <p className="text-xs leading-5 text-slate-600">Ganti pembalut setiap beberapa jam dan lebih sering saat aliran deras. <a href={hygieneSource} className={linkStyle} target="_blank" rel="noreferrer">Panduan CDC</a></p>
  </div>;
}

type CareSummary = { flow: MenstrualDailyFlow; pain: number | null; symptoms: string[] };

function MenstrualAi({ summary }: { summary: CareSummary }) {
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState(false);
  const activeRequest = useRef<AbortController | null>(null);

  useEffect(() => () => activeRequest.current?.abort(), []);

  const writeMessage = async () => {
    if (!consent || activeRequest.current) return;
    const controller = new AbortController();
    activeRequest.current = controller;
    setBusy(true);
    setError(false);
    setMessage('');
    try {
      const text = await requestAi('/api/ai/menstrual', { ...summary, consent }, controller.signal);
      if (!controller.signal.aborted) setMessage(text);
    } catch {
      if (!controller.signal.aborted) setError(true);
    } finally {
      if (activeRequest.current === controller) {
        activeRequest.current = null;
        setBusy(false);
      }
    }
  };

  return <div className="space-y-3 rounded-xl border border-violet-200 bg-violet-50 p-3 text-violet-950">
    <h3 className="flex items-center gap-2 text-sm font-semibold"><Sparkles size={16} aria-hidden="true"/>Pesan dari AI</h3>
    <label className="flex items-start gap-2 text-xs leading-5">
      <input type="checkbox" checked={consent} onChange={(event) => {
        setConsent(event.target.checked);
        if (!event.target.checked) {
          activeRequest.current?.abort();
          activeRequest.current = null;
          setBusy(false);
          setMessage('');
          setError(false);
        }
      }} className="mt-1 accent-violet-700"/>
      <span>Saya setuju mengirim pilihan aliran, skala nyeri, dan daftar gejala ini ke Gemini untuk mendapatkan pesan dukungan. Catatan pribadi dan riwayat tetap di perangkat.</span>
    </label>
    <button type="button" disabled={!consent || busy} onClick={() => void writeMessage()} className="rounded-lg bg-violet-700 px-3 py-2.5 text-xs font-semibold text-white hover:bg-violet-800 disabled:opacity-50">{busy ? 'Sedang menulis…' : message ? 'Tulis pesan baru' : 'Buat pesan untukku'}</button>
    {error && <p role="alert" className="text-xs leading-5">Gemini belum bisa menjawab. Coba lagi nanti atau lihat panduan di atas.</p>}
    {message && <p role="status" className="whitespace-pre-wrap break-words rounded-lg bg-white p-3 text-sm leading-6">{message}</p>}
  </div>;
}

export function MenstrualCare({ summary, rapidFullPads, prolonged, dayKey }: {
  summary: CareSummary;
  rapidFullPads: boolean;
  prolonged: boolean;
  dayKey: string;
}) {
  const { pain, flow, symptoms } = summary;
  const severePain = pain !== null && pain >= 7;
  const hasDiscomfort = (pain !== null && pain > 0) || symptoms.length > 0;
  const hasCramps = symptoms.includes('Kram') || symptoms.includes('Nyeri punggung') || (pain !== null && pain > 0 && symptoms.length === 0);
  const showCarePrompt = severePain || flow === 'Deras' || rapidFullPads || prolonged;
  const hasCheckIn = pain !== null || symptoms.length > 0 || flow !== 'Tidak ada';

  return <section className="space-y-3 rounded-2xl border border-rose-200 bg-gradient-to-br from-rose-50 via-white to-violet-50 p-4 shadow-sm sm:p-5">
    <div className="flex items-start gap-3">
      <div aria-hidden="true" className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-rose-100 text-lg font-bold text-rose-800">{hasDiscomfort ? ':(' : <Heart size={20}/>}</div>
      <div><h2 className="font-semibold text-slate-900">Teman haid</h2><p className="mt-1 text-sm leading-5 text-slate-700">{severePain ? 'Kedengarannya berat. Kamu boleh minta bantuan dan ditemani.' : hasDiscomfort ? 'Pelan-pelan, ya. Kamu boleh istirahat dan memberi tubuhmu waktu.' : hasCheckIn ? 'Terima kasih sudah meluangkan waktu buat cek kondisi tubuhmu.' : 'Isi aliran, nyeri, atau gejala di Catatan harian untuk melihat dukungan sesuai kondisimu.'}</p></div>
    </div>
    {showCarePrompt && <div aria-live="polite" className="space-y-1.5 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs leading-5 text-amber-950">
      <h3 className="font-semibold">{rapidFullPads ? 'Pembalut cepat penuh berulang kali' : 'Saatnya pertimbangkan bantuan medis'}</h3>
      {rapidFullPads && <p>Catatan menunjukkan pembalut penuh dalam satu jam atau kurang pada dua sela ganti berturut-turut. Jika ini sedang terjadi, segera hubungi tenaga kesehatan. <a className={linkStyle} href={bleedingSource} target="_blank" rel="noreferrer">Panduan CDC</a></p>}
      {prolonged && <p>Ada perdarahan yang tercatat lebih dari 7 hari berturut-turut. Bicarakan dengan tenaga kesehatan. <a className={linkStyle} href={bleedingSource} target="_blank" rel="noreferrer">Panduan CDC</a></p>}
      {!rapidFullPads && flow === 'Deras' && <p>Jika pembalut penuh hampir setiap jam, hubungi tenaga kesehatan. <a className={linkStyle} href={bleedingSource} target="_blank" rel="noreferrer">Panduan CDC</a></p>}
      {severePain && <p>Jika nyeri sangat berat atau lebih parah dari biasanya dan pereda nyeri tidak membantu, segera cari pertolongan medis. <a className={linkStyle} href={painSource} target="_blank" rel="noreferrer">Panduan NHS</a></p>}
      {(rapidFullPads || flow === 'Deras') && <p>Jika perdarahan sangat deras disertai hampir pingsan, pingsan, atau sesak napas, segera ke IGD.</p>}
    </div>}
    {hasDiscomfort && !showCarePrompt && <div className="space-y-2 rounded-xl bg-white p-3 text-sm text-slate-700">
      <h3 className="font-semibold text-slate-900">Yang bisa kamu coba</h3>
      <p>{hasCramps ? 'Coba kompres hangat di perut bawah dengan botol yang dibungkus kain. Kalau nyaman, jalan pelan atau lakukan yoga ringan.' : 'Ambil jeda jika tubuh terasa lelah. Kalau nyaman, coba jalan pelan atau mandi air hangat.'} <a href={painSource} className={linkStyle} target="_blank" rel="noreferrer">Panduan NHS</a></p>
      {hasCramps && <details className="rounded-lg bg-rose-50 p-2.5 text-xs leading-5">
        <summary className="cursor-pointer font-semibold text-rose-950">Pilihan pereda nyeri haid</summary>
        <p className="mt-2">Parasetamol atau ibuprofen bisa membantu kram haid. Ikuti aturan kemasan dan tanyakan ke apoteker jika ragu. Jangan menggandakan parasetamol dari beberapa obat. Tanyakan dulu sebelum memakai ibuprofen jika mungkin hamil, punya riwayat tukak lambung atau gangguan ginjal, atau sedang minum pengencer darah.</p>
        <p className="mt-1"><a href="https://www.nhs.uk/medicines/paracetamol-for-adults/" className={linkStyle} target="_blank" rel="noreferrer">NHS · Parasetamol</a> · <a href="https://www.nhs.uk/medicines/ibuprofen-for-adults/" className={linkStyle} target="_blank" rel="noreferrer">NHS · Ibuprofen</a></p>
      </details>}
    </div>}
    {hasCheckIn && !showCarePrompt && <MenstrualAi key={`${dayKey}:${JSON.stringify(summary)}`} summary={summary}/>}
  </section>;
}
