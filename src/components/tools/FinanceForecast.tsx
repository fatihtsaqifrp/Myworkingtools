import { useEffect, useState } from 'react';
import { AlertTriangle, LoaderCircle, Sparkles } from 'lucide-react';
import { requestAi } from '../../utils/ai-request';

type PeriodPoint = { key: string; label: string; income: number; expense: number };
type ForecastPeriod = { period: string; income: number; expense: number };
type SavingTip = { category: string; percent: number; reason: string };
type Forecast = { periods: ForecastPeriod[]; tips: SavingTip[] };
const money = (value: number) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(value);

function parseForecast(raw: string, expectedCount: number): Forecast {
  const json = raw.match(/\{[\s\S]*\}/)?.[0];
  if (!json) throw new Error('AI tidak mengembalikan data grafik yang bisa dibaca. Coba lagi.');
  const value = JSON.parse(json) as { forecast?: unknown; tips?: unknown };
  if (!Array.isArray(value.forecast) || value.forecast.length < expectedCount) throw new Error('Data forecast dari AI belum lengkap. Coba lagi.');
  const periods = value.forecast.slice(0, expectedCount).map((item) => {
    const point = item as Record<string, unknown>;
    const income = Number(point.income); const expense = Number(point.expense);
    if (!Number.isFinite(income) || !Number.isFinite(expense)) throw new Error('Angka forecast dari AI tidak valid. Coba lagi.');
    return { period: String(point.period ?? point.month ?? ''), income: Math.max(0, income), expense: Math.max(0, expense) };
  });
  const tips = Array.isArray(value.tips) ? value.tips.slice(0, 4).flatMap((item) => {
    const tip = item as Record<string, unknown>;
    const percent = Number(tip.percent);
    return typeof tip.category === 'string' && Number.isFinite(percent) && percent > 0
      ? [{ category: tip.category, percent: Math.min(100, percent), reason: String(tip.reason ?? '') }]
      : [];
  }) : [];
  return { periods, tips };
}

function path(points: Array<{ x: number; y: number }>) { return points.map(({ x, y }, index) => `${index ? 'L' : 'M'} ${x} ${y}`).join(' '); }

export function FinanceForecast({ history, dailyHistory, categories, book }: { history: PeriodPoint[]; dailyHistory: PeriodPoint[]; categories: Array<{ name: string; value: number }>; book: 'personal' | 'business' }) {
  const [granularity, setGranularity] = useState<'daily' | 'monthly'>('daily');
  const [forecast, setForecast] = useState<Forecast | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [consent, setConsent] = useState(false);
  const selectedHistory = granularity === 'daily' ? dailyHistory : history;
  const forecastCount = granularity === 'daily' ? 7 : 3;
  useEffect(() => { setForecast(null); setError(''); setConsent(false); }, [selectedHistory, categories, book]);
  const run = async () => {
    if (!consent) return;
    setBusy(true); setError('');
    const controller = new AbortController();
    try {
      const response = await requestAi('/api/ai/finance', {
        prompt: `Buat prediksi ${book === 'personal' ? 'keuangan pribadi' : 'keuangan perusahaan'} untuk ${forecastCount} ${granularity === 'daily' ? 'hari' : 'bulan'} setelah data terakhir dan saran pengurangan biaya. Gunakan hanya tren yang ada, jangan menganggapnya kepastian. Saran penghematan hanya untuk kategori pengeluaran yang diberikan, realistis dan tidak mengorbankan kebutuhan pokok. Kembalikan JSON saja dengan bentuk {"forecast":[{"period":"${granularity === 'daily' ? 'YYYY-MM-DD' : 'YYYY-MM'}","income":angka,"expense":angka}],"tips":[{"category":"nama kategori","percent":angka 1-30,"reason":"alasan singkat"}]}. Forecast harus tepat ${forecastCount} ${granularity === 'daily' ? 'tanggal harian' : 'bulan'}; jika data terbatas gunakan rerata dan pola yang terlihat. Maksimal 4 tips.`,
        context: JSON.stringify({ granularitas: granularity === 'daily' ? 'harian' : 'bulanan', riwayat: selectedHistory.map(({ key, income, expense }) => ({ periode: key, pemasukan: income, pengeluaran: expense })), pengeluaranPerKategori: categories.map(({ name, value }) => ({ kategori: name, jumlah: value })) }),
      }, controller.signal);
      setForecast(parseForecast(response, forecastCount));
    } catch (cause) { setForecast(null); setError(cause instanceof Error ? cause.message : 'Forecast gagal dibuat.'); }
    finally { setBusy(false); }
  };
  const combined = forecast ? [...selectedHistory, ...forecast.periods.map((item) => ({ key: item.period, label: granularity === 'daily' ? item.period.slice(5) : new Intl.DateTimeFormat('id-ID', { month: 'short' }).format(new Date(`${item.period}-01T12:00:00`)), income: item.income, expense: item.expense }))] : selectedHistory;
  const max = Math.max(1, ...combined.flatMap((item) => [item.income, item.expense]));
  const coords = (field: 'income' | 'expense') => combined.map((item, index) => ({ x: 44 + index * (590 / Math.max(1, combined.length - 1)), y: 192 - item[field] / max * 150 }));
  const historicalCount = history.length;
  const splitX = 44 + Math.max(0, historicalCount - 1) * (590 / Math.max(1, combined.length - 1));
  const incomePoints = coords('income'); const expensePoints = coords('expense');
  const tips = forecast?.tips.map((tip) => ({ ...tip, value: (categories.find((item) => item.name.toLocaleLowerCase() === tip.category.toLocaleLowerCase())?.value ?? 0) * tip.percent / 100 }));

  return <article className="rounded-2xl border border-violet-200 bg-white p-4 shadow-sm sm:p-5">
    <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="flex items-center gap-2 font-semibold text-slate-900"><Sparkles size={17} className="text-violet-600"/>Forecast & opsi penghematan AI</h2><p className="mt-1 text-xs text-slate-500">Prediksi tiga bulan dari riwayat transaksi. Garis putus-putus menandai estimasi.</p></div><button type="button" onClick={() => void run()} disabled={busy || !consent || history.every((item) => item.income === 0 && item.expense === 0)} className="inline-flex items-center gap-2 rounded-lg bg-violet-600 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50">{busy ? <LoaderCircle size={14} className="animate-spin"/> : <Sparkles size={14} />}{busy ? 'Menganalisis…' : forecast ? 'Perbarui forecast' : 'Buat forecast'}</button></div>
    <label className="mt-3 flex items-start gap-2 rounded-lg bg-amber-50 p-3 text-[11px] leading-5 text-amber-900"><input type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} className="mt-0.5"/><span>Saya setuju mengirim ringkasan transaksi dan kategori pengeluaran ke Gemini untuk membuat perkiraan. Data keuangan dapat bersifat sensitif.</span></label>
    {history.every((item) => item.income === 0 && item.expense === 0) ? <p className="mt-4 rounded-xl bg-slate-50 p-4 text-xs text-slate-500">Catat transaksi beberapa bulan untuk membuat forecast.</p> : <>
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-[10px] text-slate-600"><span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-blue-500"/>Pemasukan</span><span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-rose-500"/>Pengeluaran</span>{forecast && <span className="text-slate-500">— aktual · - - prediksi AI</span>}<span className="ml-auto inline-flex rounded-lg border border-slate-200 p-0.5"><button type="button" onClick={() => { setGranularity('daily'); setForecast(null); setError(''); }} className={`rounded-md px-2 py-1 ${granularity === 'daily' ? 'bg-violet-600 text-white' : 'text-slate-600'}`}>Harian</button><button type="button" onClick={() => { setGranularity('monthly'); setForecast(null); setError(''); }} className={`rounded-md px-2 py-1 ${granularity === 'monthly' ? 'bg-violet-600 text-white' : 'text-slate-600'}`}>Bulanan</button></span></div>
      <svg viewBox="0 0 680 235" role="img" aria-label="Grafik forecast pemasukan dan pengeluaran" className="mt-2 h-auto w-full overflow-visible"><line x1="42" y1="192" x2="640" y2="192" stroke="#cbd5e1"/><line x1={splitX} y1="26" x2={splitX} y2="194" stroke="#c4b5fd" strokeDasharray="4 5"/>{[incomePoints, expensePoints].map((points, series) => <g key={series}><path d={path(points.slice(0, historicalCount))} fill="none" stroke={series ? '#f43f5e' : '#3b82f6'} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/><path d={path(points.slice(Math.max(0, historicalCount - 1)))} fill="none" stroke={series ? '#f43f5e' : '#3b82f6'} strokeOpacity={forecast ? 0.7 : 0} strokeWidth="3" strokeDasharray="7 6" strokeLinecap="round" strokeLinejoin="round">{forecast && <animate attributeName="stroke-dashoffset" from="26" to="0" dur="1.2s" fill="freeze"/>}</path>{points.map((point, index) => <circle key={index} cx={point.x} cy={point.y} r="3.5" fill={series ? '#f43f5e' : '#3b82f6'}><title>{combined[index]?.label}: {money(combined[index]?.[series ? 'expense' : 'income'] ?? 0)}</title></circle>)}</g>)}{combined.map((item, index) => <text key={`${item.key}-${index}`} x={44 + index * (590 / Math.max(1, combined.length - 1))} y="216" textAnchor="middle" fill="#64748b" fontSize="10">{item.label}</text>)}</svg>
      {forecast && <div className="mt-2 grid gap-2 sm:grid-cols-3">{forecast.periods.map((item) => <div key={item.period} className="rounded-lg bg-violet-50 p-3 text-xs"><p className="font-semibold text-violet-900">{item.period}</p><p className="mt-1 text-slate-600">Pemasukan {money(item.income)}</p><p className="text-slate-600">Pengeluaran {money(item.expense)}</p></div>)}</div>}
      {tips?.length ? <div className="mt-4"><h3 className="text-xs font-semibold text-slate-800">Opsi pengurangan pengeluaran</h3><div className="mt-2 grid gap-2 sm:grid-cols-2">{tips.map((tip) => <div key={tip.category} className="rounded-lg bg-emerald-50 p-3 text-xs"><p className="font-semibold text-emerald-900">{tip.category} · target {tip.percent.toFixed(0)}%</p><p className="mt-1 leading-5 text-emerald-800">{tip.reason}{tip.value > 0 ? ` Potensi sekitar ${money(tip.value)} dari pengeluaran kategori saat ini.` : ''}</p></div>)}</div></div> : null}
      {error && <p role="alert" className="mt-3 flex gap-2 rounded-lg bg-rose-50 p-3 text-xs text-rose-800"><AlertTriangle size={14} className="shrink-0"/>{error}</p>}
    </>}
    <p className="mt-3 text-[10px] leading-4 text-slate-500">Perkiraan AI mengikuti kualitas dan kelengkapan catatan, bukan jaminan hasil. Tinjau saran sebelum mengubah anggaran.</p>
  </article>;
}
