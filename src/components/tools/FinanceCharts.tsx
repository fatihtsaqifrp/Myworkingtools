import { useLayoutEffect, useRef, useState } from 'react';
import './finance-charts.css';

const currency = new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 });
const money = (value: number) => currency.format(value);
const compact = new Intl.NumberFormat('id-ID', { notation: 'compact', maximumFractionDigits: 1 });
type Row = { name: string; value: number };
type Point = { key: string; label: string; income: number | null; expense: number | null; note?: string };

export function Distribution({ rows, title, subtitle, balances = false }: {
  rows: Row[]; title: string; subtitle: string; balances?: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  const total = rows.reduce((sum, row) => sum + row.value, 0);
  const high = Math.max(0, ...rows.map(row => row.value));
  const low = Math.min(0, ...rows.map(row => row.value));
  const scale = (balances ? high - low : total) || 1;
  return <figure className="ledger-panel" data-picture aria-label={title}>
    <figcaption><h2>{title}</h2><p>{subtitle}</p></figcaption>
    {!rows.length && <p>Belum ada data untuk dibandingkan.</p>}
    {(expanded ? rows : rows.slice(0, 5)).map(({ name, value }, i) =>
      <div className="ledger-row" key={i}>
        <div><span>{name}</span><b>{money(value)}</b>
          {!balances && <small>{total ? (value / total * 100).toLocaleString('id-ID', { maximumFractionDigits: 1 }) : 0}%</small>}</div>
        <div aria-hidden="true" className="ledger-track">
          {low < 0 && <em style={{left: -low / scale * 100 + '%'}}/>}
          <i className={value < 0 ? 'out' : balances ? 'in' : ''} style={{left: (Math.min(0, value) - low) / scale * 100 + '%', width: Math.abs(value) / scale * 100 + '%'}}/>
        </div>
      </div>)}
    {rows.length > 5 && <button className="ledger-action" type="button" onClick={() => setExpanded(!expanded)}>{expanded ? 'Ringkas' : 'Lihat semua (' + rows.length + ')'}</button>}
    {!!rows.length && <div className="ledger-total"><span>Total</span><b>{money(total)}</b></div>}
  </figure>;
}

export function FlowChart({ points, forecast = false, title }: { points: Point[]; forecast?: boolean; title: string }) {
  const [selected, select] = useState('');
  const viewport = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const box = viewport.current;
    const currentBar = box?.querySelector<HTMLButtonElement>('[aria-pressed="true"]');
    if (!box || !currentBar) return;
    const distance = currentBar.getBoundingClientRect().left - box.getBoundingClientRect().left;
    if (distance < 0 || distance + currentBar.offsetWidth > box.clientWidth) {
      box.scrollLeft += distance - box.clientWidth / 2 + currentBar.offsetWidth / 2;
    }
  }, [selected, points.length]);
  const valid = points.filter(p => p.income !== null || p.expense !== null);
  if (!valid.length) return <p>Belum ada catatan untuk rentang ini.</p>;
  const peak = Math.max(1, ...valid.flatMap(p => [p.income ?? 0, p.expense ?? 0]));
  const unit = 10 ** Math.floor(Math.log10(peak));
  const max = Math.ceil(peak / unit * 2) * unit / 2;
  const current = points.find(p => p.key === selected) ?? valid.find(p => p.expense === peak || p.income === peak) ?? valid[0];
  const render = (n: number | null) => n === null ? '—' : money(n);
  const net = current.income !== null && current.expense !== null ? current.income - current.expense : null;
  return <figure data-picture aria-label={title} className={'flows' + (forecast ? ' estimated' : '')}>
    <figcaption aria-live="polite">
      <div><b>{current.label}</b><small>{current.note || (current.income === null ? 'Belum ada data' : forecast ? 'Estimasi' : 'Tercatat')}</small></div>
      <div><span>Masuk</span><b>{render(current.income)}</b></div>
      <div><span>Keluar</span><b>{render(current.expense)}</b></div>
      <div><span>Selisih</span><b>{render(net)}</b></div>
    </figcaption>
    <div className="plot">
      <div className="axis" aria-hidden="true"><span>Rp {compact.format(max)}</span><span>{compact.format(max / 2)}</span><span>0</span></div>
      <div className="flow-scroll" ref={viewport}>
        <div className="flow-days" style={{minWidth: points.length * (forecast || points.length <= 12 ? 62 : 34)}}>
          {points.map((point,i) => <button key={point.key} type="button" aria-pressed={point === current}
            aria-label={point.label + ', masuk ' + render(point.income) + ', keluar ' + render(point.expense) + ' ' + (point.note || (point.income === null ? 'belum ada data' : ''))}
            onClick={() => select(point.key)} onFocus={() => select(point.key)}>
            <span aria-hidden="true">
              {point.income === null && point.expense === null ? '–' : <>
                <i className="in" style={{height: (point.income ?? 0) / max * 100 + '%'}}/>
                <i className="out" style={{height: (point.expense ?? 0) / max * 100 + '%'}}/>
              </>}
            </span>
            <small>{!forecast && points.length > 12 && i % 2 ? '' : point.label}</small>
          </button>)}
        </div>
      </div>
    </div>
    <p>Pilih batang untuk melihat nominal.{points.some(p => p.income === null) && (forecast ? ' Tanda – berarti data belum cukup.' : ' Tanda – berarti belum ada catatan.')}</p>
  </figure>;
}
