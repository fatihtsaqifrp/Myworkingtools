import { useMemo, useRef, useState } from 'react';
import imageCompression from 'browser-image-compression';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { Camera, Check, Clipboard, Download, Plus, Receipt, ScanLine, Share2, Trash2, Users } from 'lucide-react';

type Person = { id: string; name: string };
type BillItem = { id: string; name: string; amount: number; people: string[] };
type ReceiptTax = { name: string; amount: number };
type ReceiptAnalysis = {
  merchantName?: string; currency?: string; items?: Array<{ name: string; quantity: string; amount: number }>;
  subtotal?: number; taxes?: ReceiptTax[]; taxesIncludedInSubtotal?: boolean; serviceCharge?: number; tip?: number;
  discount?: number; total?: number; notes?: string; error?: string; source?: 'ocr-text' | 'vision' | 'ocr-fallback';
};
const inputClass = 'w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-indigo-400 focus:ring-4 focus:ring-indigo-100 dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:placeholder:text-slate-500 dark:focus:ring-indigo-950';
const cardClass = 'rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-5';
const money = (n: number) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(Math.round(n));
const uid = () => Math.random().toString(36).slice(2, 10);
const starterPeople: Person[] = [{ id: uid(), name: 'Aku' }, { id: uid(), name: 'Teman' }];
const OCR_MAX_BYTES = 1024 * 1024;
const amountFromReceipt = (value: string) => Number(value.replace(/rp\.?/ig, '').replace(/[^\d]/g, '')) || 0;

function fallbackParseOcrText(text: string): ReceiptAnalysis {
  const lines = text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  const items: NonNullable<ReceiptAnalysis['items']> = [];
  const taxes: ReceiptTax[] = [];
  let pendingName = '';
  let subtotal = 0;
  let total = 0;
  let serviceCharge = 0;
  let tip = 0;
  let discount = 0;
  const excluded = /^(subtotal|sub\s*total|grand\s*total|total\s+qty|total|jumlah|ppn|pajak|tax|service|layanan|tip|discount|diskon|payment|cash|credit|debit|change|kembali|balance|sisa|limit|history|riwayat|status|due|kasir|no\.?\s*(?:telp|\d))/i;
  for (const original of lines) {
    const line = original.replace(/\s{2,}/g, ' ');
    const labeledMoney = line.match(/^(sub\s*total|subtotal|grand\s*total|total|jumlah|ppn|pajak|tax|service|layanan|tip|discount|diskon)\s*[:\-]?\s*(?:rp\.?\s*)?([\d][\d.,]*)\s*$/i);
    if (labeledMoney) {
      const amount = amountFromReceipt(labeledMoney[2]);
      const label = labeledMoney[1].toLowerCase();
      if (/^(sub\s*total|subtotal)$/.test(label)) subtotal = amount;
      else if (/^(grand\s*total|total|jumlah)$/.test(label) && !/^total\s+qty$/i.test(label)) total = amount;
      else if (/^(ppn|pajak|tax)$/.test(label)) taxes.push({ name: labeledMoney[1], amount });
      else if (/^(service|layanan)$/.test(label)) serviceCharge = amount;
      else if (label === 'tip') tip = amount;
      else discount = amount;
      pendingName = '';
      continue;
    }
    const numbered = line.match(/^\d{1,3}[.)]\s*(.+)$/);
    if (numbered && /[a-zA-ZÀ-ÿ]/.test(numbered[1])) { pendingName = numbered[1].trim(); continue; }
    if (excluded.test(line)) { pendingName = ''; continue; }
    const quantityPrice = line.match(/^\d+(?:[.,]\d+)?\s*(.*?)\s+[x×]\s*(?:rp\.?\s*)?([\d][\d.,]*)\s*$/i);
    if (quantityPrice) {
      const name = pendingName || quantityPrice[1].trim();
      const amount = amountFromReceipt(quantityPrice[2]);
      if (name && amount) items.push({ name, quantity: line.split(/[x×]/)[0].trim(), amount });
      pendingName = '';
      continue;
    }
    const amountOnly = line.match(/^(?:rp\.?\s*)?([\d][\d.,]*)\s*$/i);
    if (amountOnly) {
      if (pendingName) items.push({ name: pendingName, quantity: '', amount: amountFromReceipt(amountOnly[1]) });
      pendingName = '';
      continue;
    }
    const inline = line.match(/^(.+?)\s+(?:rp\.?\s*)?([\d][\d.,]*)\s*$/i);
    if (inline && /[a-zA-ZÀ-ÿ]/.test(inline[1]) && !excluded.test(inline[1]) && !/^\d{1,4}[./-]\d{1,2}[./-]\d{2,4}\b/.test(inline[1].trim())) {
      const name = inline[1].replace(/^\d{1,3}[.)]\s*/, '').trim();
      const amount = amountFromReceipt(inline[2]);
      if (name && amount && !/^rp\.?$/i.test(name)) items.push({ name, quantity: '', amount });
      pendingName = '';
      continue;
    }
    if (/[a-zA-ZÀ-ÿ]/.test(line)) pendingName = line.replace(/^\d{1,3}[.)]\s*/, '').trim();
  }
  if (!items.length) throw new Error('OCR menemukan teks, tetapi item belum dapat dipasangkan dengan harga. Coba foto lebih dekat/lurus atau masukkan item manual.');
  return { items, subtotal: subtotal || items.reduce((sum, item) => sum + item.amount, 0), taxes, serviceCharge, tip, discount, total: total || subtotal, currency: 'IDR', notes: 'Cadangan lokal dari teks OCR. Periksa semua nama dan angka secara manual.', source: 'ocr-fallback' };
}

async function readJsonResponse(response: Response): Promise<ReceiptAnalysis & { text?: string }> {
  const raw = await response.text();
  try { return JSON.parse(raw) as ReceiptAnalysis & { text?: string }; }
  catch { throw new Error(`Server mengembalikan respons yang tidak bisa dibaca (HTTP ${response.status}). Coba muat ulang halaman.`); }
}

async function prepareFileForOcr(file: File): Promise<File | null> {
  if (/\.(pdf|png|jpe?g|gif|tif|tiff|bmp)$/i.test(file.name) && file.size <= OCR_MAX_BYTES) return file;
  if (!file.type.startsWith('image/') || !/^image\/(jpeg|png|webp)$/i.test(file.type)) return null;
  try {
    const compressed = await imageCompression(file, { maxSizeMB: 0.94, maxWidthOrHeight: 2200, initialQuality: 0.9, fileType: 'image/jpeg', useWebWorker: true });
    if (compressed.size > OCR_MAX_BYTES) return null;
    return new File([compressed], 'bon-split-bill.jpg', { type: 'image/jpeg', lastModified: Date.now() });
  } catch { return null; }
}

export function SplitBillTool() {
  const [people, setPeople] = useState<Person[]>(starterPeople);
  const [items, setItems] = useState<BillItem[]>([]);
  const [newName, setNewName] = useState('');
  const [taxPct, setTaxPct] = useState('');
  const [servicePct, setServicePct] = useState('');
  const [tipPct, setTipPct] = useState('');
  const [discount, setDiscount] = useState('');
  const [receiptTotal, setReceiptTotal] = useState<number | null>(null);
  const [receiptAnalysis, setReceiptAnalysis] = useState<ReceiptAnalysis | null>(null);
  const [pendingFile, setPendingFile] = useState<File | null>(null);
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
  const handleFileSelected = (file?: File) => {
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) { setNotice('Ukuran bon maksimal 4 MB.'); return; }
    setNotice('');
    setPendingFile(file);
  };
  const analyzePendingFile = async () => {
    const file = pendingFile;
    if (!file) return;
    setBusy(true);
    setReceiptAnalysis(null);
    let ocrError = '';
    let ocrText = '';
    try {
      let result: ReceiptAnalysis | null = null;
      const ocrFile = await prepareFileForOcr(file);
      if (ocrFile) {
        setNotice('Langkah 1/2 · Membaca tulisan dengan OCR…');
        try {
          const ocrForm = new FormData();
          ocrForm.append('file', ocrFile, ocrFile.name);
          const ocrResponse = await fetch('/api/ocr', { method: 'POST', body: ocrForm });
          const ocrResult = await readJsonResponse(ocrResponse);
          if (!ocrResponse.ok || typeof ocrResult.text !== 'string' || ocrResult.text.trim().length < 8) {
            throw new Error(typeof ocrResult.error === 'string' ? ocrResult.error : 'OCR tidak menemukan teks yang cukup jelas.');
          }
          ocrText = ocrResult.text;
          setNotice('Langkah 2/2 · Gemini sedang memilah item, PPN, dan total dari teks OCR…');
          const textForm = new FormData();
          textForm.append('text', ocrResult.text);
          const textResponse = await fetch('/api/split-bill/parse', { method: 'POST', body: textForm });
          const parsedText = await readJsonResponse(textResponse);
          if (!textResponse.ok || !Array.isArray(parsedText.items)) throw new Error(typeof parsedText.error === 'string' ? parsedText.error : `Gemini gagal memilah teks OCR (HTTP ${textResponse.status}).`);
          result = parsedText;
        } catch (error) {
          ocrError = error instanceof Error ? error.message : 'Layanan OCR gagal.';
        }
      } else {
        ocrError = 'File ini tidak bisa diproses OCR (format/ukuran); memakai pembacaan foto Gemini sebagai cadangan.';
      }

      if (!result && ocrText && /(kuota|quota|batas permintaan|http 401|http 403|api.?key|gemini_api_key|belum dikonfigurasi)/i.test(ocrError)) {
        result = fallbackParseOcrText(ocrText);
        ocrError = `Gemini tidak bisa digunakan (${ocrError}); dipakai pencocokan teks lokal.`;
      }

      if (!result) {
        setNotice(ocrError ? `OCR tidak berhasil (${ocrError}). Mencoba membaca foto langsung…` : 'Mencoba pembacaan langsung…');
        try {
          const imageForm = new FormData();
          imageForm.append('file', file, file.name);
          const imageResponse = await fetch('/api/split-bill/parse', { method: 'POST', body: imageForm });
          const imageResult = await readJsonResponse(imageResponse);
          if (!imageResponse.ok || !Array.isArray(imageResult.items) || !imageResult.items.length) {
            throw new Error(typeof imageResult.error === 'string' ? imageResult.error : `Gemini gagal (HTTP ${imageResponse.status}).`);
          }
          result = imageResult;
        } catch (error) {
          const visionError = error instanceof Error ? error.message : 'Pembacaan foto Gemini gagal.';
          if (!ocrText) throw new Error(ocrError ? `OCR: ${ocrError} · Gemini: ${visionError}` : visionError);
          result = fallbackParseOcrText(ocrText);
          ocrError = `AI tidak berhasil (${visionError}); dipakai pencocokan teks lokal.`;
        }
      }

      const parsedItems = (result.items ?? []).map((item) => ({ id: uid(), name: item.quantity ? `${item.name} · ${item.quantity}` : item.name, amount: Math.max(0, Math.round(item.amount)), people: activePeople.map((person) => person.id) })).filter((item) => item.name && item.amount > 0);
      if (!parsedItems.length) throw new Error('Teks terbaca, tetapi item dan harga belum terdeteksi. Foto lebih dekat dan lurus, atau masukkan item manual.');
      const itemSubtotal = parsedItems.reduce((sum, item) => sum + item.amount, 0);
      const subtotal = result.subtotal && result.subtotal > 0 ? result.subtotal : itemSubtotal;
      const taxAmount = (result.taxes ?? []).reduce((sum, tax) => sum + tax.amount, 0);
      const discountAmount = result.discount ?? 0;
      const percent = (amount: number, base: number) => base > 0 && amount > 0 ? String(Math.round(amount / base * 10000) / 100) : '';
      const discountedBase = Math.max(0, subtotal - discountAmount);
      setItems(parsedItems);
      setTaxPct(result.taxesIncludedInSubtotal ? '' : percent(taxAmount, discountedBase));
      setServicePct(percent(result.serviceCharge ?? 0, discountedBase));
      setTipPct(percent(result.tip ?? 0, discountedBase));
      setDiscount(percent(discountAmount, subtotal));
      const expectedTotal = Math.max(0, subtotal - discountAmount + (result.taxesIncludedInSubtotal ? 0 : taxAmount) + (result.serviceCharge ?? 0) + (result.tip ?? 0));
      setReceiptTotal(result.total && result.total > 0 ? result.total : expectedTotal || null);
      setReceiptAnalysis(result);
      setPendingFile(null);
      if (fileRef.current) fileRef.current.value = '';
      const method = result.source === 'ocr-text' ? 'OCR → Gemini teks' : result.source === 'ocr-fallback' ? 'OCR → cadangan lokal' : 'Gemini foto cadangan';
      setNotice(`${parsedItems.length} item terbaca (${method}). Periksa item dan cocokkan total sebelum membagi.${ocrError && result.source !== 'ocr-text' ? ` Catatan: ${ocrError}` : ''}`);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Pembacaan bon gagal. Coba foto yang lebih jelas atau masukkan item manual.');
    } finally { setBusy(false); }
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
          <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="flex items-center gap-2 font-bold"><ScanLine size={18} className="text-indigo-600" /> Pindai dan bagi bon</h2><p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Foto atau PDF sampai 4 MB. Biasanya OCR membaca teks dulu, lalu Gemini memilah item dan PPN.</p></div>
            <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif,application/pdf,.jpg,.jpeg,.png,.webp,.heic,.heif,.pdf" capture="environment" className="hidden" onChange={(event) => handleFileSelected(event.target.files?.[0])} />
            <button type="button" disabled={busy} onClick={() => fileRef.current?.click()} className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"><Camera size={16} />{busy ? 'Sedang membaca…' : 'Pilih foto/PDF'}</button>
          </div>
          {pendingFile && !busy && <div className="mt-4 rounded-xl border border-indigo-200 bg-indigo-50/70 p-3 dark:border-indigo-900 dark:bg-indigo-950/40"><p className="break-all text-sm font-semibold text-slate-900 dark:text-slate-100">{pendingFile.name}</p><p className="mt-1 text-xs leading-5 text-slate-600 dark:text-slate-300">Kalau bisa, OCR.space membaca foto dulu lalu hanya teks bon dikirim ke Gemini. Jika OCR tidak tersedia, foto dapat dikirim langsung ke Gemini sebagai cadangan. Kedua layanan berada di luar perangkat; jangan teruskan bon dengan data pribadi/pembayaran.</p><div className="mt-3 flex flex-wrap gap-2"><button type="button" onClick={() => void analyzePendingFile()} className="rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-700">Setuju & baca bon</button><button type="button" onClick={() => { setPendingFile(null); setNotice(''); if (fileRef.current) fileRef.current.value = ''; }} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800">Batal</button></div><p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">Gemini versi gratis memiliki batas kuota dan dapat memakai data untuk peningkatan layanan. Angka akhir tetap perlu dicek.</p></div>}
          {notice && <p className="mt-3 rounded-lg bg-indigo-50 px-3 py-2 text-xs text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200" role="status">{notice}</p>}
          {receiptTotal !== null && <div className={`mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-xs ${Math.abs(calculation.total - receiptTotal) <= 2 ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200' : 'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900 dark:bg-amber-950/50 dark:text-amber-200'}`}><span>{Math.abs(calculation.total - receiptTotal) <= 2 ? '✓ Hitungan cocok dengan total bon' : 'Periksa item atau pajak: hitungan berbeda dari total bon'}</span><strong>Hitungan {money(calculation.total)} · Bon {money(receiptTotal)}</strong></div>}
          {receiptAnalysis && <div className="mt-3 space-y-2 rounded-xl bg-slate-50 p-3 text-xs text-slate-700 dark:bg-slate-950 dark:text-slate-300"><div className="flex flex-wrap gap-x-4 gap-y-1"><span>{receiptAnalysis.merchantName || 'Nama toko tidak terbaca'}</span><span>Mata uang: {receiptAnalysis.currency || 'tidak diketahui'}</span></div>{(receiptAnalysis.taxes ?? []).map((tax, index) => <p key={`${tax.name}-${index}`} className="flex justify-between"><span>{tax.name}{receiptAnalysis.taxesIncludedInSubtotal ? ' · sudah termasuk' : ''}</span><strong>{money(tax.amount)}</strong></p>)}{receiptAnalysis.taxesIncludedInSubtotal && <p className="text-slate-500 dark:text-slate-400">Pajak sudah ada di harga item, jadi tidak ditambahkan lagi ke total.</p>}{receiptAnalysis.serviceCharge ? <p className="flex justify-between"><span>Biaya layanan terdeteksi</span><strong>{money(receiptAnalysis.serviceCharge)}</strong></p> : null}{receiptAnalysis.tip ? <p className="flex justify-between"><span>Tip terdeteksi</span><strong>{money(receiptAnalysis.tip)}</strong></p> : null}{receiptAnalysis.discount ? <p className="flex justify-between"><span>Diskon terdeteksi</span><strong>−{money(receiptAnalysis.discount)}</strong></p> : null}{receiptAnalysis.notes && <p className="border-t border-slate-200 pt-2 dark:border-slate-800">Periksa: {receiptAnalysis.notes}</p>}</div>}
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
