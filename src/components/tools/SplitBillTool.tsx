import { useMemo, useRef, useState } from 'react';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { Camera, Check, ChevronDown, Clipboard, Download, Plus, Receipt, ScanLine, Share2, Trash2, Users } from 'lucide-react';

type Person = { id: string; name: string };
type BillItem = { id: string; name: string; amount: number; people: string[] };
type ParsedReceipt = { items: BillItem[]; printedTotal: number | null };
const inputClass = 'w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-indigo-400 focus:ring-4 focus:ring-indigo-100 dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:placeholder:text-slate-500 dark:focus:ring-indigo-950';
const cardClass = 'rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-5';
const money = (n: number) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(Math.round(n));
const uid = () => Math.random().toString(36).slice(2, 10);
const starterPeople: Person[] = [{ id: uid(), name: 'Aku' }, { id: uid(), name: 'Teman' }];

function parseReceipt(text: string, defaultPeople: string[]): ParsedReceipt {
  const skip = /^(subtotal|sub total|total|grand total|jumlah|tax|pajak|ppn|service|layanan|tip|change|cash|debit|credit|tunai|kembali|discount|diskon|qty|amount|terima kasih|payment|balance|uang muka|sisa|limit|saldo|kartu|history|riwayat|status|tipe|due|kasir|no\.?\s*(?:telp|\d)|tanggal)/i;
  const lines = text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  const parseAmount = (value: string) => {
    const cleaned = value.replace(/rp\.?/ig, '').replace(/[^\d.,]/g, '');
    if (!cleaned || !/\d/.test(cleaned)) return 0;
    const lastSeparator = Math.max(cleaned.lastIndexOf('.'), cleaned.lastIndexOf(','));
    const decimals = lastSeparator >= 0 ? cleaned.length - lastSeparator - 1 : 0;
    const normalized = lastSeparator >= 0 && decimals > 0 && decimals < 3
      ? `${cleaned.slice(0, lastSeparator).replace(/[.,]/g, '')}.${cleaned.slice(lastSeparator + 1)}`
      : cleaned.replace(/[.,]/g, '');
    const amount = Number(normalized);
    return Number.isFinite(amount) && amount > 0 ? amount : 0;
  };
  const isDescription = (value: string) => /[a-zA-ZÀ-ÿ]/.test(value)
    && !/^rp\b/i.test(value)
    && !/^\d{1,4}[./-]\d{1,2}[./-]\d{2,4}\b/.test(value)
    && !/^(?:[x×*\-_=\s]*\d+[x×*\-_=\s]*)+$/.test(value)
    && !skip.test(value)
    && value.length >= 2;
  const candidates: BillItem[] = [];
  let pendingName = '';
  let pendingSummary: 'subtotal' | 'total' | null = null;
  let printedTotal: number | null = null;
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index].replace(/\s{2,}/g, ' ');
    const subtotalLabelOnly = /^sub\s*total\s*[:\-]?$/i.test(line);
    const totalLabelOnly = /^(?:grand\s*total|total|jumlah)\s*[:\-]?$/i.test(line);
    if (subtotalLabelOnly || totalLabelOnly) {
      pendingSummary = subtotalLabelOnly ? 'subtotal' : 'total';
      pendingName = '';
      continue;
    }
    const subtotalLine = line.match(/^(?:sub\s*total|subtotal)\s*[:\-]?\s*(?:rp\.?\s*)?([\d][\d.,]*)\s*$/i);
    const totalLine = line.match(/^(?:grand\s*total|total|jumlah)\s*[:\-]?\s*(?:rp\.?\s*)?([\d][\d.,]*)\s*$/i);
    if (subtotalLine) { printedTotal = parseAmount(subtotalLine[1]); pendingSummary = null; }
    else if (!printedTotal && totalLine && !/\bqty\b/i.test(line)) { printedTotal = parseAmount(totalLine[1]); pendingSummary = null; }

    const numberedName = line.match(/^\s*\d{1,3}[.)]\s*(.+?)\s*$/);
    if (numberedName && isDescription(numberedName[1].trim())) {
      pendingName = numberedName[1].trim();
      const sameLinePrice = pendingName.match(/\s+[x×]\s*(?:rp\.?\s*)?([\d][\d.,]*)\s*$/i);
      if (sameLinePrice) {
        const name = pendingName.slice(0, sameLinePrice.index).trim().replace(/\s+\d+(?:[.,]\d+)?(?:\s+(?:lusin|pcs?|ml|gr|g|kg|liter|l|btl|botol|pack|paket|cup))?$/i, '').trim();
        const amount = parseAmount(sameLinePrice[1]);
        if (name && amount) candidates.push({ id: uid(), name, amount, people: [...defaultPeople] });
        pendingName = '';
      }
      continue;
    }

    // POS receipts commonly put the product title on one line and "quantity x price" below it.
    const quantityPrice = line.match(/^\s*(\d+(?:[.,]\d+)?)\s*(.*?)\s+[x×]\s*(?:rp\.?\s*)?([\d][\d.,]*)\s*$/i);
    if (quantityPrice) {
      const amount = parseAmount(quantityPrice[3]);
      const detail = [quantityPrice[1], quantityPrice[2]].filter(Boolean).join(' ').trim();
      const name = pendingName || (isDescription(detail) ? detail : '');
      if (name && amount) candidates.push({ id: uid(), name, amount, people: [...defaultPeople] });
      pendingName = '';
      continue;
    }

    // OCR may flatten the product title and its quantity line into a single line.
    const namedQuantityPrice = line.match(/^(.+?)\s+\d+(?:[.,]\d+)?(?:\s+.*?)?\s+[x×]\s*(?:rp\.?\s*)?([\d][\d.,]*)\s*$/i);
    if (namedQuantityPrice && isDescription(namedQuantityPrice[1].trim())) {
      const amount = parseAmount(namedQuantityPrice[2]);
      const name = namedQuantityPrice[1].trim();
      if (name && amount) candidates.push({ id: uid(), name, amount, people: [...defaultPeople] });
      pendingName = '';
      continue;
    }

    // Some OCR responses omit the quantity marker but preserve a title followed by a price line.
    const amountOnly = line.match(/^(?:rp\.?\s*)?([\d][\d.,]*)\s*$/i);
    if (amountOnly) {
      if (pendingSummary) {
        const amount = parseAmount(amountOnly[1]);
        if (pendingSummary === 'subtotal' || printedTotal === null) printedTotal = amount || printedTotal;
        pendingSummary = null;
        pendingName = '';
        continue;
      }
      if (pendingName) {
        const amount = parseAmount(amountOnly[1]);
        if (amount) candidates.push({ id: uid(), name: pendingName, amount, people: [...defaultPeople] });
        pendingName = '';
      }
      continue;
    }

    if (skip.test(line)) { pendingName = ''; continue; }
    const inline = line.match(/^(.+?)\s+(?:rp\.?\s*)?([\d][\d.,]*)\s*$/i);
    if (inline && isDescription(inline[1].trim())) {
      const amount = parseAmount(inline[2]);
      if (amount) candidates.push({ id: uid(), name: inline[1].trim(), amount, people: [...defaultPeople] });
      pendingName = '';
      continue;
    }
    if (isDescription(line)) pendingName = line.replace(/^\d{1,3}[.)]\s*/, '').trim();
  }
  return { items: candidates.slice(0, 60), printedTotal };
}

export function SplitBillTool() {
  const [people, setPeople] = useState<Person[]>(starterPeople);
  const [items, setItems] = useState<BillItem[]>([]);
  const [newName, setNewName] = useState('');
  const [taxPct, setTaxPct] = useState('');
  const [servicePct, setServicePct] = useState('');
  const [tipPct, setTipPct] = useState('');
  const [discount, setDiscount] = useState('');
  const [receiptText, setReceiptText] = useState('');
  const [receiptTotal, setReceiptTotal] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  const activePeople = useMemo(() => people.filter((person) => person.name.trim()), [people]);
  const rows = useMemo(() => items.map((item) => {
    const assigned = item.people;
    const share = item.amount / Math.max(assigned.length, 1);
    return { item, assigned, share };
  }), [items, activePeople]);
  const calculation = useMemo(() => {
    const bases = Object.fromEntries(activePeople.map((person) => [person.id, 0])) as Record<string, number>;
    rows.forEach(({ item, assigned, share }) => assigned.forEach((personId) => { if (personId in bases) bases[personId] += share; }));
    const subtotal = Object.values(bases).reduce((sum, value) => sum + value, 0);
    const discountAmount = subtotal * Math.min(100, Math.max(0, Number(discount) || 0)) / 100;
    const net = subtotal - discountAmount;
    const taxAmount = net * Math.max(0, Number(taxPct) || 0) / 100;
    const serviceAmount = net * Math.max(0, Number(servicePct) || 0) / 100;
    const tipAmount = net * Math.max(0, Number(tipPct) || 0) / 100;
    const multiplier = subtotal ? (net + taxAmount + serviceAmount + tipAmount) / subtotal : 0;
    return { bases, subtotal, discountAmount, taxAmount, serviceAmount, tipAmount, total: net + taxAmount + serviceAmount + tipAmount, totals: Object.fromEntries(activePeople.map((person) => [person.id, bases[person.id] * multiplier])) as Record<string, number> };
  }, [rows, activePeople, taxPct, servicePct, tipPct, discount]);

  const addPerson = () => {
    const name = newName.trim();
    if (!name) return;
    const person = { id: uid(), name };
    setPeople((current) => [...current, person]);
    setNewName('');
  };
  const addItem = () => setItems((current) => [...current, { id: uid(), name: '', amount: 0, people: activePeople.map((person) => person.id) }]);
  const updateItem = (id: string, change: Partial<BillItem>) => setItems((current) => current.map((item) => item.id === id ? { ...item, ...change } : item));
  const handleOcr = async (file?: File) => {
    if (!file) return;
    if (file.size > 1024 * 1024) { setNotice('Ukuran bon maksimal 1 MB.'); return; }
    if (!window.confirm('File bon akan dikirim melalui server ke OCR.space untuk dibaca. Hindari bon yang berisi informasi pribadi. Lanjutkan?')) return;
    setBusy(true); setNotice('Sedang membaca bon…');
    try {
      const body = new FormData(); body.append('file', file, file.name);
      const response = await fetch('/api/ocr', { method: 'POST', body });
      const result = await response.json() as { text?: unknown; error?: unknown };
      if (!response.ok || typeof result.text !== 'string') throw new Error(typeof result.error === 'string' ? result.error : 'Teks bon belum bisa dibaca.');
      setReceiptText(result.text);
      const parsed = parseReceipt(result.text, activePeople.map((person) => person.id));
      setReceiptTotal(parsed.printedTotal);
      if (parsed.items.length) { setItems(parsed.items); setNotice(`${parsed.items.length} item terbaca. Periksa nama dan harganya ya.`); }
      else setNotice('Teks terbaca, tetapi item belum dikenali otomatis. Tambahkan item secara manual dan gunakan teks OCR sebagai acuan.');
    } catch (error) { setNotice(error instanceof Error ? error.message : 'OCR gagal.'); }
    finally { setBusy(false); if (fileRef.current) fileRef.current.value = ''; }
  };
  const copySummary = async () => {
    const text = [`Rincian bagi tagihan · Total ${money(calculation.total)}`, ...activePeople.map((person) => `${person.name}: ${money(calculation.totals[person.id] || 0)}`)].join('\n');
    try { await navigator.clipboard.writeText(text); setNotice('Rincian disalin.'); } catch { setNotice(text); }
  };
  const exportPdf = async () => {
    const pdf = await PDFDocument.create();
    const page = pdf.addPage([595, 842]);
    const font = await pdf.embedFont(StandardFonts.Helvetica);
    const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
    const navy = rgb(0.09, 0.12, 0.25); const violet = rgb(0.34, 0.31, 0.86); const muted = rgb(0.38, 0.42, 0.5);
    page.drawRectangle({ x: 0, y: 712, width: 595, height: 130, color: navy });
    page.drawText('RINCIAN BAGI TAGIHAN', { x: 42, y: 790, size: 11, font: bold, color: rgb(0.73, 0.75, 1) });
    page.drawText('Makan bareng, hitung bareng.', { x: 42, y: 755, size: 23, font: bold, color: rgb(1, 1, 1) });
    page.drawText(`Dibuat ${new Date().toLocaleDateString('id-ID')}`, { x: 42, y: 731, size: 10, font, color: rgb(0.82, 0.84, 0.9) });
    let y = 675;
    page.drawText('ITEM DAN PEMBAGIAN', { x: 42, y, size: 10, font: bold, color: violet }); y -= 25;
    for (const { item, assigned } of rows.filter((row) => row.item.name.trim())) {
      if (y < 170) break;
      const names = activePeople.filter((person) => assigned.includes(person.id)).map((person) => person.name).join(', ') || 'Belum dibagi';
      page.drawText(item.name.slice(0, 48), { x: 42, y, size: 11, font: bold, color: navy });
      page.drawText(`${money(item.amount)}  ·  ${names.slice(0, 62)}`, { x: 42, y: y - 15, size: 9, font, color: muted }); y -= 39;
    }
    y = Math.min(y - 5, 285);
    page.drawLine({ start: { x: 42, y }, end: { x: 553, y }, thickness: 1, color: rgb(0.88, 0.89, 0.93) }); y -= 24;
    for (const [label, amount] of [['Subtotal', calculation.subtotal], ['Diskon', -calculation.discountAmount], ['Pajak', calculation.taxAmount], ['Layanan', calculation.serviceAmount], ['Tip', calculation.tipAmount]] as [string, number][]) {
      page.drawText(label, { x: 42, y, size: 10, font, color: muted }); page.drawText(money(amount), { x: 430, y, size: 10, font, color: navy }); y -= 18;
    }
    y -= 4; page.drawText('TOTAL TAGIHAN', { x: 42, y, size: 12, font: bold, color: navy }); page.drawText(money(calculation.total), { x: 420, y, size: 14, font: bold, color: violet }); y -= 34;
    page.drawText('BAYAR PER ORANG', { x: 42, y, size: 10, font: bold, color: violet }); y -= 22;
    for (const person of activePeople) { page.drawText(person.name.slice(0, 42), { x: 42, y, size: 11, font: bold, color: navy }); page.drawText(money(calculation.totals[person.id] || 0), { x: 420, y, size: 11, font: bold, color: navy }); y -= 19; }
    page.drawText('Dibuat dengan Bagi Tagihan · periksa kembali angka bon sebelum pembayaran.', { x: 42, y: 34, size: 8, font, color: muted });
    const chart = pdf.addPage([595, 842]);
    chart.drawRectangle({ x: 0, y: 712, width: 595, height: 130, color: navy });
    chart.drawText('RINGKASAN VISUAL', { x: 42, y: 790, size: 11, font: bold, color: rgb(0.73, 0.75, 1) });
    chart.drawText('Pembagian yang transparan.', { x: 42, y: 755, size: 23, font: bold, color: rgb(1, 1, 1) });
    chart.drawText(`Total ${money(calculation.total)} · ${activePeople.length} orang`, { x: 42, y: 731, size: 10, font, color: rgb(0.82, 0.84, 0.9) });
    chart.drawText('BAGIAN PER ORANG', { x: 42, y: 675, size: 10, font: bold, color: violet });
    const maxPersonTotal = Math.max(1, ...Object.values(calculation.totals));
    activePeople.forEach((person, index) => {
      const cy = 625 - index * 66;
      const value = calculation.totals[person.id] || 0;
      chart.drawText(person.name.slice(0, 34), { x: 42, y: cy + 11, size: 11, font: bold, color: navy });
      chart.drawText(money(value), { x: 430, y: cy + 11, size: 11, font: bold, color: navy });
      chart.drawRectangle({ x: 42, y: cy - 8, width: 500, height: 12, color: rgb(0.93, 0.94, 0.98) });
      if (value > 0) chart.drawRectangle({ x: 42, y: cy - 8, width: Math.max(3, 500 * value / maxPersonTotal), height: 12, color: violet });
    });
    const breakdownY = Math.max(170, 600 - activePeople.length * 66);
    chart.drawLine({ start: { x: 42, y: breakdownY }, end: { x: 553, y: breakdownY }, thickness: 1, color: rgb(0.88, 0.89, 0.93) });
    chart.drawText('KOMPONEN TAGIHAN', { x: 42, y: breakdownY - 25, size: 10, font: bold, color: violet });
    [['Subtotal', calculation.subtotal], ['Diskon', -calculation.discountAmount], ['Pajak', calculation.taxAmount], ['Layanan', calculation.serviceAmount], ['Tip', calculation.tipAmount]].forEach(([label, value], index) => {
      const by = breakdownY - 52 - index * 21;
      chart.drawText(String(label), { x: 42, y: by, size: 10, font, color: muted });
      chart.drawText(money(Number(value)), { x: 430, y: by, size: 10, font, color: navy });
    });
    chart.drawText('Grafik menampilkan nilai akhir setiap orang, termasuk alokasi proporsional biaya tambahan.', { x: 42, y: 34, size: 8, font, color: muted });
    const bytes = await pdf.save(); const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: 'application/pdf' }));
    const link = document.createElement('a'); link.href = url; link.download = 'rincian-bagi-tagihan.pdf'; link.click(); URL.revokeObjectURL(url);
  };

  return <div className="mx-auto w-full min-w-0 max-w-[1440px] space-y-5 overflow-x-clip pb-8 text-slate-900 dark:text-slate-100">
    <header className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-950 via-indigo-900 to-violet-800 p-5 text-white shadow-xl shadow-indigo-950/10 sm:p-8">
      <div className="absolute -right-10 -top-16 h-56 w-56 rounded-full border-[30px] border-white/5" />
      <div className="relative flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-xl"><span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-medium"><Receipt size={14} /> Split bill, tanpa hitung manual</span>
          <h1 className="mt-4 text-2xl font-bold tracking-tight sm:text-4xl">Siapa pesan apa?</h1>
          <p className="mt-2 max-w-lg text-sm leading-6 text-indigo-100">Masukkan bon, tentukan siapa berbagi tiap item, lalu bagi pajak dan tip secara proporsional.</p></div>
        <div className="rounded-2xl border border-white/15 bg-white/10 px-4 py-3 backdrop-blur"><p className="text-xs text-indigo-100">Total tagihan</p><p className="mt-1 text-xl font-bold sm:text-2xl">{money(calculation.total)}</p></div>
      </div>
    </header>

    <div className="grid min-w-0 gap-5 xl:grid-cols-[minmax(0,1.55fr)_minmax(300px,0.85fr)]">
      <div className="min-w-0 space-y-5">
        <section className={cardClass}>
          <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="flex items-center gap-2 font-bold"><ScanLine size={18} className="text-indigo-600" /> Mulai dari bon</h2><p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Foto atau PDF sampai 1 MB. Hasil OCR bisa diedit sebelum dibagi.</p></div>
            <input ref={fileRef} type="file" accept="image/*,.pdf" className="hidden" onChange={(event) => void handleOcr(event.target.files?.[0])} />
            <button type="button" disabled={busy} onClick={() => fileRef.current?.click()} className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"><Camera size={16} />{busy ? 'Membaca…' : 'Pindai bon'}</button>
          </div>
          {notice && <p className="mt-3 rounded-lg bg-indigo-50 px-3 py-2 text-xs text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200" role="status">{notice}</p>}
          {receiptTotal !== null && <div className={`mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-xs ${Math.abs(items.reduce((sum, item) => sum + item.amount, 0) - receiptTotal) <= 1 ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200' : 'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900 dark:bg-amber-950/50 dark:text-amber-200'}`}><span>{Math.abs(items.reduce((sum, item) => sum + item.amount, 0) - receiptTotal) <= 1 ? '✓ Jumlah item cocok dengan total yang terbaca' : 'Periksa item: jumlahnya berbeda dari total yang terbaca'}</span><strong>Item {money(items.reduce((sum, item) => sum + item.amount, 0))} · Bon {money(receiptTotal)}</strong></div>}
          {receiptText && <details className="mt-3"><summary className="flex cursor-pointer list-none items-center gap-1 text-xs font-medium text-slate-500">Lihat teks hasil OCR <ChevronDown size={14} /></summary><textarea className={`${inputClass} mt-2 min-h-24`} value={receiptText} onChange={(event) => setReceiptText(event.target.value)} aria-label="Teks hasil OCR" /></details>}
        </section>

        <section className={cardClass}>
          <div className="mb-4 flex items-center justify-between"><div><h2 className="flex items-center gap-2 font-bold"><Receipt size={18} className="text-indigo-600" /> Item bon</h2><p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Pilih orang yang berbagi item. Centang lebih dari satu untuk membaginya rata.</p></div><button type="button" onClick={addItem} className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"><Plus size={15} /> Item</button></div>
          <div className="space-y-3">{items.map((item) => <div key={item.id} className="rounded-xl border border-slate-100 bg-slate-50/80 p-3 dark:border-slate-800 dark:bg-slate-950/50">
            <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_minmax(92px,112px)_32px] gap-2"><input className={`${inputClass} min-w-0`} value={item.name} onChange={(event) => updateItem(item.id, { name: event.target.value })} placeholder="Nama item" aria-label="Nama item" /><label className="relative min-w-0"><span className="sr-only">Harga item</span><input className={`${inputClass} min-w-0 pl-8 text-right`} type="text" inputMode="decimal" value={item.amount || ''} onChange={(event) => updateItem(item.id, { amount: Number(event.target.value.replace(/[^\d]/g, '')) || 0 })} placeholder="Harga" /><span className="absolute left-2.5 top-2.5 text-xs text-slate-400">Rp</span></label><button type="button" aria-label="Hapus item" onClick={() => setItems((current) => current.filter((entry) => entry.id !== item.id))} className="grid place-items-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950"><Trash2 size={16} /></button></div>
            <div className="mt-2 flex flex-wrap gap-2">{activePeople.map((person) => <label key={person.id} className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs transition ${item.people.includes(person.id) ? 'border-indigo-300 bg-indigo-50 text-indigo-800 dark:border-indigo-800 dark:bg-indigo-950 dark:text-indigo-200' : 'border-slate-200 bg-white text-slate-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400'}`}><input type="checkbox" className="accent-indigo-600" checked={item.people.includes(person.id)} onChange={(event) => updateItem(item.id, { people: event.target.checked ? [...item.people, person.id] : item.people.filter((id) => id !== person.id) })} />{person.name}</label>)}</div>
          </div>)}
          {!items.length && <p className="rounded-xl border border-dashed border-slate-300 py-8 text-center text-sm text-slate-500 dark:border-slate-700">Belum ada item. Pindai bon atau tambahkan item untuk mulai menghitung.</p>}</div>
        </section>

        <section className={cardClass}>
          <h2 className="flex items-center gap-2 font-bold"><Users size={18} className="text-indigo-600" /> Orang di meja</h2>
          <div className="mt-3 flex flex-wrap gap-2">{people.map((person) => <div key={person.id} className="flex items-center gap-2 rounded-xl bg-slate-100 py-1.5 pl-3 pr-2 dark:bg-slate-800"><input aria-label="Nama orang" className="w-24 bg-transparent text-sm font-medium outline-none" value={person.name} onChange={(event) => setPeople((current) => current.map((entry) => entry.id === person.id ? { ...entry, name: event.target.value } : entry))} /><button type="button" aria-label={`Hapus ${person.name}`} onClick={() => { setPeople((current) => current.filter((entry) => entry.id !== person.id)); setItems((current) => current.map((item) => ({ ...item, people: item.people.filter((id) => id !== person.id) }))); }} className="text-slate-400 hover:text-rose-600"><Trash2 size={14} /></button></div>)}
            <form className="flex gap-2" onSubmit={(event) => { event.preventDefault(); addPerson(); }}><input className="w-32 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-400 dark:border-slate-700 dark:bg-slate-900" value={newName} onChange={(event) => setNewName(event.target.value)} placeholder="Nama teman" /><button type="submit" className="grid w-10 place-items-center rounded-xl bg-indigo-600 text-white hover:bg-indigo-700" aria-label="Tambah orang"><Plus size={17} /></button></form>
          </div>
        </section>
      </div>

      <aside className="min-w-0 space-y-5 xl:sticky xl:top-5 xl:self-start">
        <section className={cardClass}>
          <h2 className="font-bold">Biaya tambahan</h2><p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Pajak, layanan, tip, dan diskon dibagi sesuai nilai item tiap orang.</p>
          <div className="mt-4 grid grid-cols-2 gap-3">{[['Pajak (%)', taxPct, setTaxPct], ['Layanan (%)', servicePct, setServicePct], ['Tip (%)', tipPct, setTipPct], ['Diskon (%)', discount, setDiscount]].map(([label, value, setter]) => <label key={label as string} className="text-xs font-medium text-slate-600 dark:text-slate-300">{label as string}<input className={`${inputClass} mt-1`} type="text" inputMode="decimal" placeholder="0" value={value as string} onChange={(event) => (setter as (v: string) => void)(event.target.value.replace(/[^\d.,]/g, '').replace(',', '.'))} /></label>)}</div>
          <div className="mt-5 space-y-2 border-t border-slate-100 pt-4 text-sm dark:border-slate-800"><div className="flex justify-between text-slate-500"><span>Subtotal</span><span>{money(calculation.subtotal)}</span></div>{calculation.discountAmount > 0 && <div className="flex justify-between text-emerald-700 dark:text-emerald-400"><span>Diskon</span><span>−{money(calculation.discountAmount)}</span></div>}<div className="flex justify-between text-slate-500"><span>Pajak + layanan + tip</span><span>{money(calculation.taxAmount + calculation.serviceAmount + calculation.tipAmount)}</span></div><div className="flex justify-between border-t border-slate-100 pt-3 text-base font-bold dark:border-slate-800"><span>Total</span><span className="text-indigo-700 dark:text-indigo-300">{money(calculation.total)}</span></div></div>
        </section>
        <section className={cardClass}>
          <h2 className="font-bold">Bagian tiap orang</h2><p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Termasuk alokasi pajak, layanan, tip, dan diskon.</p>
          <div className="mt-4 space-y-2">{activePeople.map((person) => <div key={person.id} className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 px-3 py-3 dark:bg-slate-950/70"><div className="min-w-0"><p className="truncate text-sm font-semibold">{person.name}</p><p className="text-[11px] text-slate-500">Item {money(calculation.bases[person.id] || 0)}</p></div><p className="shrink-0 text-sm font-bold text-indigo-700 dark:text-indigo-300">{money(calculation.totals[person.id] || 0)}</p></div>)}{!activePeople.length && <p className="text-sm text-slate-500">Tambahkan nama orang untuk melihat hitungan.</p>}</div>
          <div className="mt-4 grid grid-cols-2 gap-2"><button type="button" onClick={() => void copySummary()} className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 px-3 py-2.5 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"><Clipboard size={15} /> Salin rincian</button><button type="button" onClick={() => void exportPdf()} className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-3 py-2.5 text-xs font-semibold text-white hover:bg-indigo-700"><Download size={15} /> Unduh PDF</button></div>
          {typeof navigator !== 'undefined' && 'share' in navigator && <button type="button" onClick={() => void navigator.share({ title: 'Rincian bagi tagihan', text: [`Total ${money(calculation.total)}`, ...activePeople.map((person) => `${person.name}: ${money(calculation.totals[person.id] || 0)}`)].join('\n') }).catch(() => undefined)} className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 px-3 py-2.5 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"><Share2 size={15} /> Bagikan</button>}
          <p className="mt-3 flex items-center gap-1 text-[11px] text-slate-400"><Check size={13} /> Hitungan berjalan langsung di perangkat.</p>
        </section>
      </aside>
    </div>
  </div>;
}
