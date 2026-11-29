import { useEffect, useMemo, useState } from 'react';
import { BriefcaseBusiness, Download, FileImage, Plus, RefreshCw, Trash2, Wallet } from 'lucide-react';
import { PDFDocument, rgb, StandardFonts } from 'pdf-lib';
import { NumericInput } from '../common/NumericInput';

type Book = 'personal' | 'business';
type EntryKind = 'income' | 'expense' | 'buy' | 'sell' | 'transfer';
type Profile = { id: string; name: string; businessName: string };
type LedgerAccount = { id: string; profileId: string; book: Book; name: string; openingBalance: number };
type Receipt = { name: string; type: string; data: string };
type AssetType = 'stock' | 'mutual_fund' | 'gold';
type Entry = { id: string; profileId: string; book: Book; date: string; kind: EntryKind; description: string; category: string; amount: number; account: string; accountId?: string; destinationAccountId?: string; assetType?: AssetType; symbol?: string; quantity?: number; unitPrice?: number; receipt?: Receipt };
type Quote = { price: number; currency: string; asOf: string; source: string };
type FinanceStore = { profiles: Profile[]; entries: Entry[]; quotes: Record<string, Quote>; accounts?: LedgerAccount[] };

const DB_NAME = 'fatih-finance-ledger-v1';
const STORE_NAME = 'app-state';
const ENTRY_KINDS: { value: EntryKind; label: string }[] = [
  { value: 'income', label: 'Pemasukan' }, { value: 'expense', label: 'Pengeluaran' },
  { value: 'buy', label: 'Beli aset' }, { value: 'sell', label: 'Jual aset' }, { value: 'transfer', label: 'Transfer antar rekening' },
];
const PERSONAL_CATEGORIES: Record<EntryKind, string[]> = {
  income: ['Gaji', 'Usaha sampingan', 'Bonus', 'Bunga / dividen', 'Hadiah', 'Lainnya'],
  expense: ['Makan', 'Rumah', 'Transportasi', 'Tagihan', 'Kesehatan', 'Pendidikan', 'Belanja', 'Hiburan', 'Lainnya'],
  buy: ['Investasi'], sell: ['Pencairan investasi'], transfer: ['Transfer internal'],
};
const BUSINESS_CATEGORIES: Record<EntryKind, string[]> = {
  income: ['Penjualan', 'Pendapatan jasa', 'Pendapatan lain', 'Bunga / dividen'],
  expense: ['HPP / bahan baku', 'Gaji', 'Sewa', 'Utilitas', 'Transportasi', 'Pemasaran', 'Perlengkapan', 'Pajak & biaya', 'Beban lain'],
  buy: ['Pembelian investasi'], sell: ['Penjualan investasi'], transfer: ['Transfer internal'],
};
const IDR = new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 });
const money = (value: number) => IDR.format(Number.isFinite(value) ? value : 0);
const monthKey = (date = new Date()) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
const blankStore = (): FinanceStore => ({ profiles: [{ id: crypto.randomUUID(), name: 'Saya', businessName: '' }], entries: [], quotes: {} });
function ensureLedgerAccounts(value: FinanceStore): FinanceStore {
  const accounts = [...(value.accounts ?? [])];
  for (const profile of value.profiles) for (const book of ['personal', 'business'] as Book[]) {
    for (const name of ['Kas', 'Bank', 'E-wallet']) {
      if (!accounts.some((item) => item.profileId === profile.id && item.book === book && item.name === name)) accounts.push({ id: crypto.randomUUID(), profileId: profile.id, book, name, openingBalance: 0 });
    }
  }
  const entries = value.entries.map((entry) => {
    if (entry.accountId && accounts.some((item) => item.id === entry.accountId)) return entry;
    let ledger = accounts.find((item) => item.profileId === entry.profileId && item.book === entry.book && item.name === entry.account);
    if (!ledger) { ledger = { id: crypto.randomUUID(), profileId: entry.profileId, book: entry.book, name: entry.account || 'Kas', openingBalance: 0 }; accounts.push(ledger); }
    return { ...entry, accountId: ledger.id };
  });
  return { ...value, entries, accounts };
}

function openDb() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE_NAME, { keyPath: 'id' });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function readStore(): Promise<FinanceStore | null> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const request = db.transaction(STORE_NAME, 'readonly').objectStore(STORE_NAME).get('main');
    request.onsuccess = () => { db.close(); resolve(request.result?.value ?? null); };
    request.onerror = () => { db.close(); reject(request.error); };
  });
}

async function writeStore(value: FinanceStore) {
  const db = await openDb();
  return new Promise<void>((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, 'readwrite');
    transaction.objectStore(STORE_NAME).put({ id: 'main', value });
    transaction.oncomplete = () => { db.close(); resolve(); };
    transaction.onerror = () => { db.close(); reject(transaction.error); };
  });
}

function readAsDataUrl(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error('Bon gagal dibaca.'));
    reader.onerror = () => reject(new Error('Bon gagal dibaca.'));
    reader.readAsDataURL(file);
  });
}

function saveBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob); const link = document.createElement('a');
  link.href = url; link.download = filename; link.click(); window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function monthLabel(month: string) {
  const [year, value] = month.split('-').map(Number);
  return new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric' }).format(new Date(year, value - 1, 1));
}

export function FinanceTool() {
  const [store, setStore] = useState<FinanceStore | null>(null);
  const [book, setBook] = useState<Book>('personal');
  const [profileId, setProfileId] = useState('');
  const [month, setMonth] = useState(monthKey());
  const [kind, setKind] = useState<EntryKind>('expense');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('');
  const [amount, setAmount] = useState(0);
  const [account, setAccount] = useState('');
  const [destinationAccount, setDestinationAccount] = useState('');
  const [newAccountName, setNewAccountName] = useState('');
  const [openingBalance, setOpeningBalance] = useState(0);
  const [assetType, setAssetType] = useState<AssetType>('stock');
  const [symbol, setSymbol] = useState('');
  const [quantity, setQuantity] = useState(0);
  const [unitPrice, setUnitPrice] = useState(0);
  const [receipt, setReceipt] = useState<Receipt | undefined>();
  const [newProfileName, setNewProfileName] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [includeReceipts, setIncludeReceipts] = useState(true);

  useEffect(() => {
    let alive = true;
    void readStore().then((saved) => {
      if (!alive) return;
      const initial = ensureLedgerAccounts(saved ?? blankStore());
      setStore(initial); setProfileId(initial.profiles[0]?.id ?? '');
      if (!saved) void writeStore(initial).catch(() => undefined);
    }).catch(() => { if (alive) { const initial = blankStore(); setStore(initial); setProfileId(initial.profiles[0].id); setNotice('Penyimpanan lokal browser tidak tersedia.'); } });
    return () => { alive = false; };
  }, []);

  useEffect(() => { if (store) void writeStore(store).catch(() => setNotice('Data belum tersimpan. Penyimpanan browser mungkin penuh. Unduh cadangan JSON.')); }, [store]);

  const profile = store?.profiles.find((item) => item.id === profileId) ?? store?.profiles[0];
  const currentEntries = useMemo(() => (store?.entries ?? []).filter((entry) => entry.profileId === profile?.id && entry.book === book), [store?.entries, profile?.id, book]);
  const ledgerAccounts = (store?.accounts ?? []).filter((item) => item.profileId === profile?.id && item.book === book);
  const activeAccount = ledgerAccounts.find((item) => item.id === account) ?? ledgerAccounts[0];
  const activeDestinationAccount = ledgerAccounts.find((item) => item.id === destinationAccount && item.id !== activeAccount?.id) ?? ledgerAccounts.find((item) => item.id !== activeAccount?.id);
  const monthEntries = useMemo(() => currentEntries.filter((entry) => entry.date.startsWith(month)).sort((a, b) => b.date.localeCompare(a.date)), [currentEntries, month]);
  const income = monthEntries.filter((item) => item.kind === 'income').reduce((sum, item) => sum + item.amount, 0);
  const expenses = monthEntries.filter((item) => item.kind === 'expense').reduce((sum, item) => sum + item.amount, 0);
  const accountBalances = ledgerAccounts.map((ledger) => ({ ...ledger, balance: ledger.openingBalance + currentEntries.reduce((sum, entry) => sum + (entry.accountId === ledger.id ? (entry.kind === 'income' || entry.kind === 'sell' ? entry.amount : entry.kind === 'transfer' ? -entry.amount : -entry.amount) : 0) + (entry.kind === 'transfer' && entry.destinationAccountId === ledger.id ? entry.amount : 0), 0) }));
  const allCash = accountBalances.reduce((sum, item) => sum + item.balance, 0);
  const categories = book === 'personal' ? PERSONAL_CATEGORIES : BUSINESS_CATEGORIES;
  const costBySale = useMemo(() => {
    const costs = new Map<string, number>();
    const positions = new Map<string, { quantity: number; cost: number }>();
    const ordered = [...currentEntries].reverse().filter((entry) => entry.kind === 'buy' || entry.kind === 'sell').sort((a, b) => a.date.localeCompare(b.date));
    for (const entry of ordered) {
      const key = `${entry.assetType}-${entry.assetType === 'gold' ? 'GOLD' : entry.symbol}`;
      const position = positions.get(key) ?? { quantity: 0, cost: 0 };
      if (entry.kind === 'buy') { position.quantity += entry.quantity ?? 0; position.cost += entry.amount; }
      else { const sold = Math.min(position.quantity, entry.quantity ?? 0); const cost = position.quantity ? position.cost / position.quantity * sold : 0; costs.set(entry.id, cost); position.quantity -= sold; position.cost -= cost; }
      positions.set(key, position);
    }
    return costs;
  }, [currentEntries]);

  const holdings = useMemo(() => {
    const positions = new Map<string, { key: string; label: string; symbol: string; assetType: AssetType; quantity: number; cost: number }>();
    for (const entry of [...currentEntries].reverse().filter((item) => item.kind === 'buy' || item.kind === 'sell').sort((a, b) => a.date.localeCompare(b.date))) {
      const ticker = entry.assetType === 'gold' ? 'GOLD' : (entry.symbol || '').toUpperCase();
      const key = `${entry.assetType}-${ticker}`;
      const position = positions.get(key) ?? { key, label: entry.assetType === 'gold' ? 'Emas' : entry.assetType === 'mutual_fund' ? ticker : ticker, symbol: ticker, assetType: entry.assetType ?? 'stock', quantity: 0, cost: 0 };
      if (entry.kind === 'buy') { position.quantity += entry.quantity ?? 0; position.cost += entry.amount; }
      else { const sold = Math.min(position.quantity, entry.quantity ?? 0); const averageCost = position.quantity ? position.cost / position.quantity : 0; position.quantity -= sold; position.cost -= averageCost * sold; }
      positions.set(key, position);
    }
    return [...positions.values()].filter((item) => item.quantity > 0.00000001);
  }, [currentEntries]);
  const investmentValue = holdings.reduce((sum, holding) => sum + holding.quantity * (store?.quotes[holding.key]?.price ?? (holding.cost / Math.max(holding.quantity, 1e-9))), 0);
  const netWorth = allCash + investmentValue;
  const realizedGain = monthEntries.filter((entry) => entry.kind === 'sell').reduce((sum, entry) => sum + entry.amount - (costBySale.get(entry.id) ?? 0), 0);
  const profit = income - expenses + (book === 'business' ? realizedGain : 0);
  const expenseGroups = useMemo(() => {
    const groups = new Map<string, number>();
    monthEntries.filter((entry) => entry.kind === 'expense').forEach((entry) => groups.set(entry.category, (groups.get(entry.category) ?? 0) + entry.amount));
    return [...groups.entries()].map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);
  }, [monthEntries]);
  const largestExpense = monthEntries.filter((entry) => entry.kind === 'expense').sort((a, b) => b.amount - a.amount)[0];
  const monthlyTrend = useMemo(() => {
    const [year, monthNumber] = month.split('-').map(Number);
    return Array.from({ length: 6 }, (_, index) => {
      const date = new Date(year, monthNumber - 1 + index - 5, 1); const key = monthKey(date); const items = currentEntries.filter((entry) => entry.date.startsWith(key));
      return { key, label: new Intl.DateTimeFormat('id-ID', { month: 'short' }).format(date), income: items.filter((entry) => entry.kind === 'income').reduce((sum, entry) => sum + entry.amount, 0), expense: items.filter((entry) => entry.kind === 'expense').reduce((sum, entry) => sum + entry.amount, 0) };
    });
  }, [currentEntries, month]);
  const trendMax = Math.max(1, ...monthlyTrend.flatMap((item) => [item.income, item.expense]));

  useEffect(() => { if (ledgerAccounts.length) { setAccount((current) => ledgerAccounts.some((item) => item.id === current) ? current : ledgerAccounts[0].id); setDestinationAccount((current) => ledgerAccounts.some((item) => item.id === current) ? current : (ledgerAccounts[1]?.id ?? '')); } }, [profile?.id, book, ledgerAccounts.length]);
  useEffect(() => { setCategory((current) => categories[kind].includes(current) ? current : categories[kind][0]); }, [book, kind]);
  useEffect(() => { if (kind === 'buy' || kind === 'sell') setAmount(quantity * unitPrice); }, [kind, quantity, unitPrice]);

  const addProfile = () => {
    const name = newProfileName.trim(); if (!name || !store) return;
    const next = { id: crypto.randomUUID(), name, businessName: '' };
    const accounts = [...(store.accounts ?? [])];
    for (const profileBook of ['personal', 'business'] as Book[]) for (const accountName of ['Kas', 'Bank', 'E-wallet']) accounts.push({ id: crypto.randomUUID(), profileId: next.id, book: profileBook, name: accountName, openingBalance: 0 });
    setStore({ ...store, profiles: [...store.profiles, next], accounts }); setProfileId(next.id); setAccount(''); setNewProfileName(''); setNotice(`Profil ${name} dibuat. Catatan tersimpan terpisah di browser ini.`);
  };
  const updateProfile = (patch: Partial<Profile>) => { if (store && profile) setStore({ ...store, profiles: store.profiles.map((item) => item.id === profile.id ? { ...item, ...patch } : item) }); };
  const addAccount = () => {
    const name = newAccountName.trim(); if (!store || !profile || !name) return;
    if (ledgerAccounts.some((item) => item.name.toLocaleLowerCase() === name.toLocaleLowerCase())) { setNotice('Nama rekening ini sudah ada di profil.'); return; }
    const created: LedgerAccount = { id: crypto.randomUUID(), profileId: profile.id, book, name, openingBalance };
    setStore({ ...store, accounts: [...(store.accounts ?? []), created] }); setAccount(created.id); setNewAccountName(''); setOpeningBalance(0); setNotice(`Rekening ${name} ditambahkan.`);
  };

  const addEntry = () => {
    if (!store || !profile || amount <= 0 || !description.trim()) { setNotice('Isi keterangan dan nominal lebih dari nol.'); return; }
    if (!activeAccount) { setNotice('Tambahkan atau pilih rekening terlebih dahulu.'); return; }
    if (kind === 'transfer' && !activeDestinationAccount) { setNotice('Tambahkan rekening tujuan yang berbeda dari rekening sumber.'); return; }
    if ((kind === 'buy' || kind === 'sell') && (quantity <= 0 || unitPrice <= 0 || (assetType !== 'gold' && !symbol.trim()))) { setNotice('Isi nama/kode aset, jumlah unit, dan harga per unit.'); return; }
    if (kind === 'sell') { const key = `${assetType}-${assetType === 'gold' ? 'GOLD' : symbol.trim().toUpperCase()}`; const position = holdings.find((item) => item.key === key); if (!position || quantity > position.quantity) { setNotice('Jumlah jual melebihi aset yang tercatat di profil ini.'); return; } }
    const entry: Entry = { id: crypto.randomUUID(), profileId: profile.id, book, date, kind, description: description.trim(), category, amount, account: activeAccount.name, accountId: activeAccount.id, ...(kind === 'transfer' ? { destinationAccountId: activeDestinationAccount?.id } : {}), ...(kind === 'buy' || kind === 'sell' ? { assetType, symbol: assetType === 'gold' ? 'GOLD' : symbol.trim().toUpperCase(), quantity, unitPrice } : {}), ...(receipt ? { receipt } : {}) };
    setStore({ ...store, entries: [entry, ...store.entries] }); setDescription(''); setAmount(0); setQuantity(0); setUnitPrice(0); setReceipt(undefined); setNotice('Catatan ditambahkan dan disimpan lokal.');
  };

  const removeEntry = (id: string) => { if (!store || !window.confirm('Hapus catatan ini?')) return; setStore({ ...store, entries: store.entries.filter((item) => item.id !== id) }); };

  const uploadReceipt = async (file?: File) => {
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'application/pdf'].includes(file.type)) { setNotice('Bon harus berupa JPG, PNG, atau PDF.'); return; }
    if (file.size > 12 * 1024 * 1024) { setNotice('Ukuran bon maksimal 12 MB.'); return; }
    try { setReceipt({ name: file.name, type: file.type, data: await readAsDataUrl(file) }); setNotice('Bon siap dilampirkan ke transaksi.'); }
    catch { setNotice('Bon gagal dibaca. Coba file lain.'); }
  };

  const refreshPrices = async () => {
    if (!store || !holdings.length) { setNotice('Tambahkan pembelian aset terlebih dahulu.'); return; }
    setBusy(true); setNotice('Mengambil harga referensi…'); const nextQuotes = { ...store.quotes }; const failures: string[] = [];
    await Promise.all(holdings.map(async (holding) => {
      try {
        if (holding.assetType === 'gold') {
          const response = await fetch('https://xaus.com/api/v1/spot?currency=IDR&unit=gram');
          if (!response.ok) throw new Error('Harga emas gagal dimuat.');
          const data = await response.json() as { xau?: { price?: number }; price_as_of?: string; updated_at?: string };
          if (!data.xau?.price) throw new Error('Harga emas tidak tersedia.');
          nextQuotes[holding.key] = { price: data.xau.price, currency: 'IDR/gram', asOf: data.price_as_of ?? data.updated_at ?? new Date().toISOString(), source: 'XAUS spot' };
        } else if (holding.assetType === 'stock') {
          const ticker = holding.symbol.endsWith('.JK') ? holding.symbol : `${holding.symbol}.JK`;
          const target = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(ticker)}?range=5d&interval=1d`;
          const response = await fetch(`https://proxy.cors.dev/${target}`, { credentials: 'omit' });
          if (!response.ok) throw new Error(`Harga ${ticker} gagal dimuat.`);
          const data = await response.json() as { chart?: { result?: Array<{ meta?: { regularMarketPrice?: number; currency?: string; regularMarketTime?: number } }>; error?: { description?: string } } };
          const meta = data.chart?.result?.[0]?.meta;
          if (!meta?.regularMarketPrice) throw new Error(`Harga ${ticker} tidak tersedia.`);
          nextQuotes[holding.key] = { price: meta.regularMarketPrice, currency: meta.currency ?? 'IDR', asOf: new Date((meta.regularMarketTime ?? Date.now() / 1000) * 1000).toISOString(), source: 'Yahoo Finance · via cors.dev' };
        } else { return; }
      } catch { failures.push(holding.label); }
    }));
    setStore({ ...store, quotes: nextQuotes }); setBusy(false);
    setNotice(failures.length ? `Sebagian harga tidak berhasil dimuat (${failures.join(', ')}). Kamu tetap bisa memasukkan harga manual.` : 'Harga referensi diperbarui. Cek waktu dan sumber sebelum digunakan.');
  };

  const makeReport = async () => {
    if (!store || !profile) return;
    setBusy(true);
    try {
      const pdf = await PDFDocument.create(); const font = await pdf.embedFont(StandardFonts.Helvetica); const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
      let page = pdf.addPage([595, 842]); let y = 795;
      const write = (text: string, size = 10, strong = false, color = rgb(0.12, 0.16, 0.22)) => {
        if (y < 48) { page = pdf.addPage([595, 842]); y = 795; }
        page.drawText(text.slice(0, 100), { x: 42, y, size, font: strong ? bold : font, color }); y -= size + 7;
      };
      const title = book === 'personal' ? `Laporan Keuangan Pribadi · ${profile.name}` : `Laporan Pembukuan · ${profile.businessName || profile.name}`;
      write(title, 18, true); write(`Periode: ${monthLabel(month)} · Dibuat ${new Intl.DateTimeFormat('id-ID', { dateStyle: 'long' }).format(new Date())}`, 10); y -= 8;
      write('RINGKASAN', 12, true); write(`Pemasukan / pendapatan: ${money(income)}`); write(`Pengeluaran / beban: ${money(expenses)}`); if (book === 'business') write(`Laba/rugi penjualan aset: ${money(realizedGain)}`); write(`${book === 'personal' ? 'Arus kas bersih' : 'Laba (rugi) periode'}: ${money(profit)}`, 11, true); write(`Saldo kas kumulatif: ${money(allCash)}`); write(`Nilai aset investasi saat ini: ${money(investmentValue)}`); write(`Estimasi kekayaan / total aset: ${money(netWorth)}`); y -= 8;
      write(book === 'business' ? 'JURNAL UMUM (DEBIT = KREDIT)' : 'DAFTAR TRANSAKSI', 12, true);
      let totalDebits = 0; let totalCredits = 0;
      for (const entry of [...monthEntries].reverse()) {
        let debitAccount = ''; let creditAccount = ''; let debitAmount = entry.amount; let creditAmount = entry.amount;
        let extraDebit: { account: string; amount: number } | undefined; let extraCredit: { account: string; amount: number } | undefined;
        const entryAccountName = ledgerAccounts.find((item) => item.id === entry.accountId)?.name ?? entry.account;
        if (entry.kind === 'income') { debitAccount = entryAccountName; creditAccount = `Pendapatan · ${entry.category}`; }
        if (entry.kind === 'expense') { debitAccount = `Beban · ${entry.category}`; creditAccount = entryAccountName; }
        if (entry.kind === 'buy') { debitAccount = `Aset investasi · ${entry.symbol}`; creditAccount = entryAccountName; }
        if (entry.kind === 'sell') {
          const cost = costBySale.get(entry.id) ?? 0; debitAccount = entryAccountName; creditAccount = `Aset investasi · ${entry.symbol}`;
          debitAmount = entry.amount; creditAmount = cost;
          if (entry.amount > cost) extraCredit = { account: 'Laba penjualan aset', amount: entry.amount - cost };
          else if (cost > entry.amount) extraDebit = { account: 'Rugi penjualan aset', amount: cost - entry.amount };
        }
        if (entry.kind === 'transfer') { debitAccount = `Rekening · ${ledgerAccounts.find((item) => item.id === entry.destinationAccountId)?.name ?? 'Tujuan'}`; creditAccount = `Rekening · ${entryAccountName}`; }
        totalDebits += debitAmount + (extraDebit?.amount ?? 0); totalCredits += creditAmount + (extraCredit?.amount ?? 0);
        write(`${entry.date} · ${entry.description}`, 9, true);
        write(`  Debit  ${debitAccount} · ${money(debitAmount)}`, 8);
        if (extraDebit) write(`  Debit  ${extraDebit.account} · ${money(extraDebit.amount)}`, 8);
        write(`  Kredit ${creditAccount} · ${money(creditAmount)}`, 8);
        if (extraCredit) write(`  Kredit ${extraCredit.account} · ${money(extraCredit.amount)}`, 8);
        if (entry.receipt) write(`               Bon terlampir: ${entry.receipt.name}`, 8);
      }
      y -= 8; write('NERACA SALDO · BASIS KAS', 12, true);
      write(`Total debit: ${money(totalDebits)}     Total kredit: ${money(totalCredits)}     Status: ${Math.abs(totalDebits - totalCredits) < 0.01 ? 'Seimbang' : 'Periksa jurnal'}`, 9, true);
      y -= 8; write('POSISI ASET · TANPA LIABILITAS', 12, true); write(`Kas, bank, dan e-wallet: ${money(allCash)}`); accountBalances.forEach((item) => write(`  ${item.name}: ${money(item.balance)}`, 9)); write(`Portofolio investasi: ${money(investmentValue)}`); write(`Aset bersih yang tercatat: ${money(netWorth)}`, 10, true);
      write('Catatan: laporan ini disusun dari transaksi yang dicatat dan memakai pencatatan kas sederhana. Verifikasi untuk pajak, akrual, utang, dan penyusutan sebelum dipakai sebagai laporan resmi.', 8);

      if (includeReceipts) {
        for (const entry of [...monthEntries].reverse()) {
          if (!entry.receipt) continue;
          const bytes = Uint8Array.from(atob(entry.receipt.data.split(',')[1] ?? ''), (char) => char.charCodeAt(0));
          if (entry.receipt.type === 'application/pdf') {
            try { const source = await PDFDocument.load(bytes); const copied = await pdf.copyPages(source, source.getPageIndices()); copied.forEach((receiptPage) => pdf.addPage(receiptPage)); } catch { write(`Bon PDF tidak dapat disisipkan: ${entry.receipt.name}`, 8); }
          } else {
            try {
              const image = entry.receipt.type === 'image/png' ? await pdf.embedPng(bytes) : await pdf.embedJpg(bytes);
              const receiptPage = pdf.addPage([595, 842]); receiptPage.drawText(`Bon · ${entry.date} · ${entry.description}`, { x: 42, y: 800, size: 11, font: bold });
              const scale = Math.min(510 / image.width, 730 / image.height); receiptPage.drawImage(image, { x: (595 - image.width * scale) / 2, y: 35 + (730 - image.height * scale) / 2, width: image.width * scale, height: image.height * scale });
            } catch { /* Unsupported image files remain listed in the transaction register. */ }
          }
        }
      }
      const pdfBytes = await pdf.save();
      const pdfBuffer = pdfBytes.buffer.slice(pdfBytes.byteOffset, pdfBytes.byteOffset + pdfBytes.byteLength) as ArrayBuffer;
      saveBlob(new Blob([pdfBuffer], { type: 'application/pdf' }), `laporan-${book}-${month}.pdf`); setNotice('Laporan PDF berhasil dibuat.');
    } catch { setNotice('PDF gagal dibuat. Coba kurangi jumlah bon yang disertakan.'); }
    finally { setBusy(false); }
  };

  const backup = () => { if (!store) return; saveBlob(new Blob([JSON.stringify(store, null, 2)], { type: 'application/json' }), 'cadangan-keuangan.json'); };
  const restore = async (file?: File) => { if (!file || !store) return; try { const parsed = JSON.parse(await file.text()) as FinanceStore; if (!Array.isArray(parsed.profiles) || !Array.isArray(parsed.entries)) throw new Error(); const migrated = ensureLedgerAccounts(parsed); setStore(migrated); setProfileId(migrated.profiles[0]?.id ?? ''); setAccount(''); setNotice('Cadangan berhasil dipulihkan.'); } catch { setNotice('File cadangan tidak valid.'); } };

  if (!store) return <div className="mx-auto max-w-6xl rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-600">Membuka buku keuangan lokal…</div>;

  return <section className="mx-auto max-w-6xl space-y-5">
    <header className="overflow-hidden rounded-3xl bg-gradient-to-br from-slate-950 via-slate-900 to-blue-950 p-5 text-white shadow-lg sm:p-7"><div className="flex flex-wrap items-start justify-between gap-4"><div><p className="text-xs font-semibold uppercase tracking-[.2em] text-blue-200">Catatan Keuangan Lokal</p><h1 className="mt-2 text-2xl font-bold sm:text-3xl">Keuangan & Pembukuan</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-slate-300">Catat arus kas, aset, saham, emas, serta transaksi usaha. Data tersimpan di browser perangkat ini.</p></div><div className="flex flex-wrap gap-2"><button type="button" onClick={backup} className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-3 py-2 text-xs font-semibold text-white hover:bg-white/15"><Download size={15}/>Cadangan JSON</button><label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-3 py-2 text-xs font-semibold text-white hover:bg-white/15"><FileImage size={15}/>Pulihkan<input type="file" accept="application/json,.json" className="sr-only" onChange={(event) => void restore(event.target.files?.[0])}/></label></div></div>
      <div className="mt-5 flex flex-wrap gap-2"><button type="button" onClick={() => { setBook('personal'); setKind('expense'); }} className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${book === 'personal' ? 'bg-white text-slate-900' : 'bg-white/10 text-white hover:bg-white/15'}`}><Wallet size={17}/>Keuangan Pribadi</button><button type="button" onClick={() => { setBook('business'); setKind('income'); }} className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${book === 'business' ? 'bg-white text-slate-900' : 'bg-white/10 text-white hover:bg-white/15'}`}><BriefcaseBusiness size={17}/>Pembukuan Usaha</button></div>
    </header>
    <div className="rounded-xl border border-blue-200 bg-blue-50 p-3 text-xs leading-5 text-blue-900">Privasi: transaksi dan bon disimpan di IndexedDB pada browser ini, tidak dikirim ke server. Buat profil terpisah untuk tiap orang yang memakai perangkat bersama dan ekspor cadangan secara berkala.</div>
    {notice && <p role="status" className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700">{notice}</p>}

    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {[{ label: book === 'personal' ? 'Pemasukan bulan ini' : 'Pendapatan bulan ini', value: income, tone: 'emerald' }, { label: book === 'personal' ? 'Pengeluaran bulan ini' : 'Beban bulan ini', value: expenses, tone: 'rose' }, { label: book === 'personal' ? 'Arus kas bersih' : 'Laba / rugi periode', value: profit, tone: profit >= 0 ? 'blue' : 'amber' }, { label: book === 'personal' ? 'Estimasi kekayaan' : 'Kas + aset investasi', value: netWorth, tone: 'violet' }].map((card) => <div key={card.label} className={`rounded-2xl border p-4 ${card.tone === 'emerald' ? 'border-emerald-200 bg-emerald-50' : card.tone === 'rose' ? 'border-rose-200 bg-rose-50' : card.tone === 'amber' ? 'border-amber-200 bg-amber-50' : card.tone === 'violet' ? 'border-violet-200 bg-violet-50' : 'border-blue-200 bg-blue-50'}`}><p className="text-xs font-medium text-slate-600">{card.label}</p><p className="mt-1 text-xl font-bold text-slate-900">{money(card.value)}</p><p className="mt-1 text-[10px] text-slate-500">{book === 'personal' && card.label === 'Estimasi kekayaan' ? 'Saldo kas + nilai pasar aset' : `Periode ${monthLabel(month)}`}</p></div>)}
    </div>

    {book === 'personal' && <section className="grid gap-4 lg:grid-cols-2" aria-label="Analisis keuangan pribadi">
      <article className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"><div className="flex items-start justify-between gap-3"><div><h2 className="font-semibold text-slate-900">Pengeluaran paling banyak ke mana?</h2><p className="mt-1 text-xs text-slate-500">Rincian kategori · {monthLabel(month)}</p></div><span className="rounded-full bg-rose-50 px-2.5 py-1 text-[10px] font-semibold text-rose-700">{money(expenses)}</span></div>
        {expenseGroups.length ? <div className="mt-4 space-y-3">{expenseGroups.slice(0, 6).map((item, index) => { const share = expenses ? item.value / expenses * 100 : 0; return <div key={item.name}><div className="mb-1 flex items-center justify-between gap-2 text-xs"><span className="truncate font-medium text-slate-800">{index + 1}. {item.name}</span><span className="shrink-0 text-slate-600">{money(item.value)} · {share.toFixed(0)}%</span></div><div className="h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-rose-500" style={{ width: `${share}%` }}/></div></div>; })}</div> : <p className="mt-4 rounded-xl bg-slate-50 p-4 text-xs text-slate-500">Belum ada pengeluaran pada bulan ini.</p>}
        {expenseGroups[0] && <p className="mt-4 rounded-lg bg-rose-50 p-3 text-xs leading-5 text-rose-900">Pengeluaran terbesar ada di <strong>{expenseGroups[0].name}</strong>, sebesar {money(expenseGroups[0].value)} ({(expenseGroups[0].value / Math.max(expenses, 1) * 100).toFixed(0)}% dari total).</p>}
      </article>
      <article className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"><div><h2 className="font-semibold text-slate-900">Tren enam bulan</h2><p className="mt-1 text-xs text-slate-500">Pemasukan dan pengeluaran per bulan</p></div>
        {monthlyTrend.some((item) => item.income || item.expense) ? <><div className="mt-4 flex items-center gap-4 text-[10px] text-slate-600"><span className="inline-flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-sm bg-blue-500"/>Pemasukan</span><span className="inline-flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-sm bg-rose-500"/>Pengeluaran</span></div><svg viewBox="0 0 600 210" role="img" aria-label="Grafik pemasukan dan pengeluaran enam bulan" className="mt-2 h-auto w-full overflow-visible"><line x1="25" y1="165" x2="585" y2="165" stroke="#cbd5e1" strokeWidth="1"/>{monthlyTrend.map((item, index) => { const x = 42 + index * 92; const incomeHeight = item.income / trendMax * 125; const expenseHeight = item.expense / trendMax * 125; return <g key={item.key}><rect x={x} y={165 - incomeHeight} width="27" height={incomeHeight} rx="4" fill="#3b82f6"><title>{item.label}: pemasukan {money(item.income)}</title></rect><rect x={x + 33} y={165 - expenseHeight} width="27" height={expenseHeight} rx="4" fill="#f43f5e"><title>{item.label}: pengeluaran {money(item.expense)}</title></rect><text x={x + 30} y="188" textAnchor="middle" fill="#64748b" fontSize="11">{item.label}</text></g>; })}</svg></> : <p className="mt-4 rounded-xl bg-slate-50 p-4 text-xs text-slate-500">Tambahkan transaksi agar tren bulanan tampil.</p>}
      </article>
      <article className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"><div><h2 className="font-semibold text-slate-900">Komposisi aset</h2><p className="mt-1 text-xs text-slate-500">Berdasarkan saldo dan nilai investasi saat ini</p></div>{(() => { const cash = Math.max(0, allCash); const invested = Math.max(0, investmentValue); const total = cash + invested; const cashShare = total ? cash / total * 100 : 0; return total ? <div className="mt-4"><div className="flex h-4 overflow-hidden rounded-full bg-slate-100" role="img" aria-label={`Kas ${cashShare.toFixed(0)} persen, investasi ${(100 - cashShare).toFixed(0)} persen`}><div className="bg-emerald-500" style={{ width: `${cashShare}%` }}/><div className="bg-violet-500" style={{ width: `${100 - cashShare}%` }}/></div><div className="mt-4 grid gap-3 sm:grid-cols-2"><div className="rounded-xl bg-emerald-50 p-3"><p className="text-[10px] font-medium text-emerald-800">Kas · {cashShare.toFixed(0)}%</p><p className="mt-1 text-sm font-bold text-slate-900">{money(cash)}</p></div><div className="rounded-xl bg-violet-50 p-3"><p className="text-[10px] font-medium text-violet-800">Investasi · {(100 - cashShare).toFixed(0)}%</p><p className="mt-1 text-sm font-bold text-slate-900">{money(invested)}</p></div></div><p className="mt-3 text-[10px] text-slate-500">Total aset tercatat: {money(total)}</p></div> : <p className="mt-4 rounded-xl bg-slate-50 p-4 text-xs text-slate-500">Catat saldo kas atau pembelian aset untuk melihat komposisinya.</p>; })()}</article>
      <article className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"><div><h2 className="font-semibold text-slate-900">Transaksi terbesar bulan ini</h2><p className="mt-1 text-xs text-slate-500">Pengeluaran tunggal tertinggi · {monthLabel(month)}</p></div>{largestExpense ? <div className="mt-4 rounded-xl border border-rose-100 bg-rose-50 p-4"><p className="text-xs text-rose-800">{largestExpense.date} · {largestExpense.category}</p><p className="mt-1 truncate font-semibold text-slate-900">{largestExpense.description}</p><p className="mt-2 text-xl font-bold text-rose-700">{money(largestExpense.amount)}</p></div> : <p className="mt-4 rounded-xl bg-slate-50 p-4 text-xs text-slate-500">Belum ada pengeluaran untuk dibandingkan.</p>}</article>
    </section>}

    <section className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(320px,.9fr)]">
      <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-semibold text-slate-900">Profil & periode</h2><p className="mt-1 text-xs text-slate-500">Setiap profil menyimpan buku sendiri di browser ini.</p></div><label className="text-xs font-medium text-slate-600">Lihat bulan<input type="month" value={month} onChange={(event) => setMonth(event.target.value || monthKey())} className="mt-1 block rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"/></label></div>
        <div className="grid gap-3 sm:grid-cols-[1fr_auto]"><label className="text-xs font-medium text-slate-600">Profil lokal<select value={profile?.id ?? ''} onChange={(event) => setProfileId(event.target.value)} className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900">{store.profiles.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label><div className="flex items-end gap-2"><input value={newProfileName} onChange={(event) => setNewProfileName(event.target.value)} placeholder="Nama orang baru" className="min-w-0 rounded-lg border border-slate-300 px-3 py-2.5 text-sm"/><button type="button" onClick={addProfile} className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-2.5 text-xs font-semibold text-white"><Plus size={14}/>Profil</button></div></div>
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3"><h3 className="text-xs font-semibold text-slate-800">Rekening & saldo awal</h3><p className="mt-1 text-[10px] leading-4 text-slate-500">Saldo tiap bank, kas, atau e-wallet dicatat terpisah. Saldo awal adalah saldo saat mulai mencatat.</p><div className="mt-3 grid gap-2 sm:grid-cols-[1fr_1fr_auto]"><input value={newAccountName} onChange={(event) => setNewAccountName(event.target.value)} placeholder="Contoh: BCA · rekening gaji" className="min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"/><NumericInput value={openingBalance} onValueChange={setOpeningBalance} className="min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"/><button type="button" onClick={addAccount} className="rounded-lg bg-slate-800 px-3 py-2 text-xs font-semibold text-white">Tambah rekening</button></div><div className="mt-3 grid gap-2 sm:grid-cols-2">{accountBalances.map((item) => <div key={item.id} className="flex items-center justify-between gap-2 rounded-lg bg-white px-3 py-2 text-xs"><span className="truncate text-slate-700">{item.name}</span><strong className="shrink-0 text-slate-900">{money(item.balance)}</strong></div>)}</div></div>
        {book === 'business' && <label className="block text-xs font-medium text-slate-600">Nama usaha<input value={profile?.businessName ?? ''} onChange={(event) => updateProfile({ businessName: event.target.value })} placeholder="Contoh: Toko Fatih" className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"/></label>}
        <div className="border-t border-slate-100 pt-4"><div className="mb-3"><h2 className="font-semibold text-slate-900">Tambah catatan</h2><p className="mt-1 text-xs text-slate-500">Transaksi otomatis membentuk pasangan debit dan kredit.</p></div>
          <div className="grid gap-3 sm:grid-cols-2"><label className="text-xs font-medium text-slate-600">Jenis<select value={kind} onChange={(event) => setKind(event.target.value as EntryKind)} className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm">{ENTRY_KINDS.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label><label className="text-xs font-medium text-slate-600">Tanggal<input type="date" value={date} onChange={(event) => setDate(event.target.value)} className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm"/></label><label className="text-xs font-medium text-slate-600 sm:col-span-2">Keterangan<input value={description} onChange={(event) => setDescription(event.target.value)} placeholder={kind === 'buy' || kind === 'sell' ? 'Contoh: Beli saham BBCA' : kind === 'transfer' ? 'Contoh: Pindah dana ke rekening tabungan' : 'Contoh: Belanja bulanan'} className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"/></label><label className="text-xs font-medium text-slate-600">Kategori<select value={category} onChange={(event) => setCategory(event.target.value)} className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm">{categories[kind].map((item) => <option key={item}>{item}</option>)}</select></label>
          {kind === 'buy' || kind === 'sell' ? <><label className="text-xs font-medium text-slate-600">Jenis aset<select value={assetType} onChange={(event) => setAssetType(event.target.value as AssetType)} className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm"><option value="stock">Saham Indonesia</option><option value="mutual_fund">Reksa dana</option><option value="gold">Emas · gram</option></select></label>{assetType !== 'gold' && <label className="text-xs font-medium text-slate-600">{assetType === 'stock' ? 'Kode saham BEI' : 'Nama / kode reksa dana'}<input value={symbol} onChange={(event) => setSymbol(event.target.value.toUpperCase())} placeholder={assetType === 'stock' ? 'BBCA' : 'Contoh: indeks saham'} className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"/></label>}<label className="text-xs font-medium text-slate-600">Jumlah {assetType === 'gold' ? '(gram)' : assetType === 'stock' ? '(lembar saham)' : '(unit)' }<NumericInput min={0} value={quantity} onValueChange={setQuantity} className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"/></label><label className="text-xs font-medium text-slate-600">Harga per {assetType === 'gold' ? 'gram' : assetType === 'stock' ? 'saham' : 'unit / NAB'} (IDR)<NumericInput min={0} value={unitPrice} onValueChange={setUnitPrice} className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"/></label><div className="rounded-lg bg-slate-50 p-3 text-xs text-slate-600">Nilai transaksi otomatis: <strong className="text-slate-900">{money(amount)}</strong>{assetType === 'stock' && <span className="block pt-1">Jumlah saham diisi dalam lembar, bukan lot.</span>}{assetType === 'mutual_fund' && <span className="block pt-1">Harga unit/NAB dapat diisi atau diperbarui manual.</span>}</div></> : <><label className="text-xs font-medium text-slate-600">{kind === 'transfer' ? 'Nominal transfer (IDR)' : 'Nominal (IDR)'}<NumericInput min={0} value={amount} onValueChange={setAmount} className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"/></label></>}
          <label className="text-xs font-medium text-slate-600">{kind === 'transfer' ? 'Rekening sumber' : 'Rekening kas / bank'}<select value={activeAccount?.id ?? ''} onChange={(event) => setAccount(event.target.value)} className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm">{ledgerAccounts.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>{kind === 'transfer' && <label className="text-xs font-medium text-slate-600">Rekening tujuan<select value={activeDestinationAccount?.id ?? ''} onChange={(event) => setDestinationAccount(event.target.value)} className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm">{ledgerAccounts.filter((item) => item.id !== activeAccount?.id).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>}
          <label className="text-xs font-medium text-slate-600 sm:col-span-2">Bon / bukti transaksi<input type="file" accept="image/jpeg,image/png,application/pdf" onChange={(event) => void uploadReceipt(event.target.files?.[0])} className="mt-1 block w-full rounded-lg border border-slate-200 bg-white p-2 text-xs file:mr-3 file:rounded-lg file:border-0 file:bg-blue-50 file:px-3 file:py-2 file:font-semibold file:text-blue-700"/>{receipt && <span className="mt-1 block text-emerald-700">Terlampir: {receipt.name}</span>}</label></div><button type="button" onClick={addEntry} className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700"><Plus size={17}/>Simpan transaksi</button>
        </div>
      </div>

      <div className="space-y-4">
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-semibold text-slate-900">Aset investasi</h2><p className="mt-1 text-xs text-slate-500">Saham BEI, reksa dana, dan emas; harga juga bisa diisi manual.</p></div><button type="button" disabled={busy || !holdings.some((item) => item.assetType !== 'mutual_fund')} onClick={() => void refreshPrices()} className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 disabled:opacity-50"><RefreshCw size={14} className={busy ? 'animate-spin' : ''}/>Perbarui harga</button></div>
          {!holdings.length ? <p className="mt-4 rounded-xl bg-slate-50 p-4 text-xs text-slate-500">Catat pembelian saham, reksa dana, atau emas untuk melihat portofolio di sini.</p> : <div className="mt-4 space-y-3">{holdings.map((holding) => { const quote = store.quotes[holding.key]; const fallback = holding.cost / holding.quantity; const unit = holding.assetType === 'gold' ? 'gram' : holding.assetType === 'stock' ? 'lembar saham' : 'unit'; const priceUnit = holding.assetType === 'gold' ? 'gram' : holding.assetType === 'stock' ? 'saham' : 'unit / NAB'; return <div key={holding.key} className="rounded-xl border border-slate-200 p-3"><div className="flex items-start justify-between gap-3"><div><p className="text-sm font-semibold text-slate-900">{holding.label}</p><p className="text-[11px] text-slate-500">{holding.quantity.toLocaleString('id-ID', { maximumFractionDigits: 4 })} {unit}</p></div><p className="text-right text-sm font-bold text-slate-900">{money(holding.quantity * (quote?.price ?? fallback))}</p></div><div className="mt-2 flex items-center gap-2"><span className="text-[10px] text-slate-500">Harga/{priceUnit}:</span><NumericInput min={0} value={quote?.price ?? fallback} onValueChange={(price) => setStore({ ...store, quotes: { ...store.quotes, [holding.key]: { price, currency: 'IDR', asOf: new Date().toISOString(), source: 'Input manual' } } })} className="min-w-0 flex-1 rounded-md border border-slate-300 px-2 py-1 text-xs"/>{quote && <span className="max-w-24 truncate text-[9px] text-slate-400" title={`${quote.source} · ${quote.asOf}`}>{quote.source}</span>}</div></div>; })}</div>}
          <p className="mt-3 text-[10px] leading-4 text-slate-400">Harga internet bersifat referensi, dapat terlambat, dan berbeda dari harga jual/beli aktual. Harga emas spot bukan harga toko; saham menggunakan kode BEI seperti BBCA.</p>
        </section>
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-semibold text-slate-900">Laporan & buku jurnal</h2><p className="mt-1 text-xs text-slate-500">Jurnal berpasangan, ringkasan laba/rugi, dan lampiran bon.</p></div><button type="button" disabled={busy} onClick={() => void makeReport()} className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50"><Download size={14}/>Buat PDF</button></div><label className="mt-3 flex items-center gap-2 text-xs text-slate-600"><input type="checkbox" checked={includeReceipts} onChange={(event) => setIncludeReceipts(event.target.checked)}/> Sertakan bon yang diunggah</label>
          {book === 'business' && <div className="mt-3 rounded-lg border border-blue-100 bg-blue-50 p-3 text-xs text-blue-900"><strong>Akuntansi usaha:</strong> Pemasukan, beban, pembelian aset, dan penjualan aset otomatis dicatat sebagai jurnal debit-kredit seimbang. Laporan resmi akrual, utang, persediaan, dan pajak perlu disesuaikan.</div>}
          <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3"><h3 className="text-sm font-semibold text-slate-800">Transaksi · {monthEntries.length}</h3><span className="text-xs text-slate-500">Kas: {money(allCash)}</span></div>
          <div className="mt-2 max-h-[480px] space-y-2 overflow-y-auto">{monthEntries.length ? monthEntries.map((entry) => { const source = ledgerAccounts.find((item) => item.id === entry.accountId)?.name ?? entry.account; const destination = ledgerAccounts.find((item) => item.id === entry.destinationAccountId)?.name; return <article key={entry.id} className="flex items-start justify-between gap-3 rounded-xl border border-slate-100 p-3"><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><span className={`rounded-full px-2 py-0.5 text-[9px] font-bold ${entry.kind === 'income' || entry.kind === 'sell' ? 'bg-emerald-50 text-emerald-700' : entry.kind === 'buy' ? 'bg-violet-50 text-violet-700' : entry.kind === 'transfer' ? 'bg-blue-50 text-blue-700' : 'bg-rose-50 text-rose-700'}`}>{ENTRY_KINDS.find((item) => item.value === entry.kind)?.label}</span><span className="text-[10px] text-slate-400">{entry.date}</span></div><p className="mt-1 truncate text-sm font-medium text-slate-900">{entry.description}</p><p className="text-[10px] text-slate-500">{entry.kind === 'transfer' ? `${source} → ${destination ?? 'rekening tujuan'}` : `${entry.category} · ${source}`}{entry.receipt ? ` · 📎 ${entry.receipt.name}` : ''}</p></div><div className="flex shrink-0 items-center gap-2"><span className={`text-xs font-bold ${entry.kind === 'income' || entry.kind === 'sell' ? 'text-emerald-700' : entry.kind === 'transfer' ? 'text-blue-700' : 'text-slate-800'}`}>{entry.kind === 'income' || entry.kind === 'sell' ? '+' : entry.kind === 'transfer' ? '↔ ' : '−'}{money(entry.amount)}</span><button type="button" onClick={() => removeEntry(entry.id)} aria-label="Hapus transaksi" className="rounded-md p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"><Trash2 size={14}/></button></div></article>; }) : <p className="rounded-xl bg-slate-50 p-4 text-xs text-slate-500">Belum ada catatan untuk {monthLabel(month)}.</p>}</div>
        </section>
      </div>
    </section>
  </section>;
}
