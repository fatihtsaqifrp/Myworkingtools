import { checkpoint } from '../../utils/recovery';
import { validateSiteBackupSnapshot } from '../../utils/site-data-backup';
import { FinancePlanner } from './FinancePlanner';
import type { Goal } from '../../utils/finance-planner';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Download, FileImage, FileUp, Plus, RefreshCw, Trash2, LoaderCircle } from 'lucide-react';
import { PDFDocument, rgb, StandardFonts, type PDFPage } from 'pdf-lib';
import { NumericInput } from '../common/NumericInput';
import { FinancialAssistant } from './FinancialAssistant';
import { FinanceForecast } from './FinanceForecast';
import { FINANCE_CSV_TEMPLATE, financeCsvEntryKey, parseFinanceCsv, type FinanceCsvParseResult } from '../../utils/finance-csv.mjs';

type Book = 'personal' | 'business';
type FinanceSection = 'planner' | 'overview' | 'transactions' | 'csv-import' | 'accounts' | 'portfolio' | 'debts' | 'analysis' | 'reports' | 'ai';
type EntryKind = 'income' | 'expense' | 'buy' | 'sell' | 'transfer' | 'borrow' | 'debt_payment';
type Profile = { goals?: Goal[]; id: string; name: string; businessName: string };
type LedgerAccount = { id: string; profileId: string; book: Book; name: string; openingBalance: number; accountType?: 'cash' | 'credit_card' | 'loan'; dueDay?: number; monthlyInstallment?: number };
type Receipt = { name: string; type: string; data: string };
type AssetType = 'stock' | 'mutual_fund' | 'gold';
type Entry = { id: string; profileId: string; book: Book; date: string; kind: EntryKind; description: string; category: string; amount: number; principalAmount?: number; account: string; accountId?: string; destinationAccountId?: string; assetType?: AssetType; symbol?: string; quantity?: number; unitPrice?: number; receipt?: Receipt };
type Quote = { price: number; currency: string; asOf: string; source: string };
type FinanceStore = { profiles: Profile[]; entries: Entry[]; quotes: Record<string, Quote>; accounts?: LedgerAccount[] };
type StoredFinance = { value: FinanceStore; updatedAt?: string };

const DB_NAME = 'fatih-finance-ledger-v1';
const STORE_NAME = 'app-state';
const ENTRY_KINDS: { value: EntryKind; label: string }[] = [
  { value: 'income', label: 'Pemasukan' }, { value: 'expense', label: 'Pengeluaran' },
  { value: 'buy', label: 'Beli aset' }, { value: 'sell', label: 'Jual aset' }, { value: 'transfer', label: 'Transfer antar rekening' },
  { value: 'borrow', label: 'Terima pinjaman' }, { value: 'debt_payment', label: 'Bayar utang / cicilan' },
];
const PERSONAL_CATEGORIES: Record<EntryKind, string[]> = {
  income: ['Gaji', 'Usaha sampingan', 'Bonus', 'Bunga / dividen', 'Hadiah', 'Lainnya'],
  expense: ['Makan', 'Rumah', 'Transportasi', 'Tagihan', 'Kesehatan', 'Pendidikan', 'Belanja', 'Hiburan', 'Lainnya'],
  buy: ['Investasi'], sell: ['Pencairan investasi'], transfer: ['Transfer internal'], borrow: ['Pinjaman diterima'], debt_payment: ['Pokok cicilan', 'Bunga / biaya'],
};
const BUSINESS_CATEGORIES: Record<EntryKind, string[]> = {
  income: ['Penjualan', 'Pendapatan jasa', 'Pendapatan lain', 'Bunga / dividen'],
  expense: ['HPP / bahan baku', 'Gaji', 'Sewa', 'Utilitas', 'Transportasi', 'Pemasaran', 'Perlengkapan', 'Pajak & biaya', 'Beban lain'],
  buy: ['Pembelian investasi'], sell: ['Penjualan investasi'], transfer: ['Transfer internal'], borrow: ['Pinjaman diterima'], debt_payment: ['Pokok cicilan', 'Bunga / biaya'],
};
const IDR = new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 });
const money = (value: number) => IDR.format(Number.isFinite(value) ? value : 0);
const monthKey = (date = new Date()) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
const dateKey = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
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

async function readStore(): Promise<StoredFinance | null> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const request = db.transaction(STORE_NAME, 'readonly').objectStore(STORE_NAME).get('main');
    request.onsuccess = () => {
      db.close();
      const record = request.result;
      resolve(record?.value ? { value: record.value, updatedAt: record.updatedAt } : null);
    };
    request.onerror = () => { db.close(); reject(request.error); };
  });
}

class StaleLedger extends Error {}

async function writeStore(value: FinanceStore, expected: string | null) {
  const db = await openDb();
  return new Promise<string>((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, 'readwrite');
    const records = transaction.objectStore(STORE_NAME);
    const read = records.get('main');
    const updatedAt = new Date(Math.max(Date.now(), (Date.parse(expected ?? '') || 0) + 1)).toISOString();
    let stale = false;
    read.onsuccess = () => {
      const revision = read.result ? read.result.updatedAt ?? '' : null;
      if (revision !== expected) {
        stale = true;
        transaction.abort();
        return;
      }
      records.put({ id: 'main', value, updatedAt });
    };
    transaction.oncomplete = () => { db.close(); resolve(updatedAt); };
    transaction.onabort = () => { db.close(); reject(stale ? new StaleLedger() : transaction.error); };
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

async function compressReceiptImage(dataUrl: string) {
  const image = new Image(); image.src = dataUrl;
  await image.decode();
  const scale = Math.min(1, 1800 / Math.max(image.naturalWidth, image.naturalHeight));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(image.naturalWidth * scale)); canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Foto bon tidak dapat diproses di browser ini.');
  context.fillStyle = '#fff'; context.fillRect(0, 0, canvas.width, canvas.height); context.drawImage(image, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob((value) => value ? resolve(value) : reject(new Error('Foto bon gagal dikompres.')), 'image/jpeg', 0.78));
  return new Uint8Array(await blob.arrayBuffer());
}

function saveBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob); const link = document.createElement('a');
  link.href = url; link.download = filename; link.style.display = 'none'; document.body.appendChild(link);
  link.click(); link.remove(); window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

function monthLabel(month: string) {
  const [year, value] = month.split('-').map(Number);
  return new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric' }).format(new Date(year, value - 1, 1));
}

function portfolioPositions(currentEntries: Entry[]) {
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
}

function balances(ledgerAccounts: LedgerAccount[], currentEntries: Entry[]) {
  return ledgerAccounts.map((ledger) => { const movement = currentEntries.reduce((sum, entry) => {
    if (entry.accountId === ledger.id) {
      if (ledger.accountType === 'credit_card' || ledger.accountType === 'loan') return sum + (entry.kind === 'expense' ? entry.amount : 0);
      if (entry.kind === 'income' || entry.kind === 'sell' || entry.kind === 'borrow') return sum + entry.amount;
      if (entry.kind === 'transfer' || entry.kind === 'expense' || entry.kind === 'buy' || entry.kind === 'debt_payment') return sum - entry.amount;
    }
    if (entry.destinationAccountId === ledger.id) {
      if (entry.kind === 'transfer' || entry.kind === 'borrow') return sum + entry.amount;
      if (entry.kind === 'debt_payment') return sum - (entry.principalAmount ?? entry.amount);
    }
    return sum;
  }, 0); return { ...ledger, movement, balance: ledger.openingBalance + movement }; });
}

function PaymentBreakdown({ entry, balance, onSave }: {
  entry: Entry;
  balance?: number;
  onSave: (principal: number) => void;
}) {
  const principal = entry.principalAmount ?? entry.amount;
  const [draft, setDraft] = useState<number | null>(null);
  const maximum = Math.min(entry.amount, (balance ?? 0) + principal);
  return <div className="w-full border-t border-slate-100 pt-2 text-xs text-slate-600">
    <p className={principal === 0 ? 'text-amber-800' : ''}>
      Pokok {money(principal)} · Bunga / biaya {money(entry.amount - principal)}
      {principal === 0 && ' · Utang tidak berkurang'}
    </p>
    {balance !== undefined && (draft === null ?
      <button type="button" className="mt-2 font-semibold text-blue-700" onClick={() => setDraft(principal)}>Koreksi pokok</button> :
      <div className="mt-2 space-y-2 rounded-lg bg-slate-50 p-3">
        <label className="block">Pokok sesuai tagihan (Rp)
          <input type="number" min={0} max={maximum} step="any" value={Number.isFinite(draft) ? draft : ''}
            onChange={event => setDraft(event.target.valueAsNumber)}
            className="mt-1 w-full rounded-lg border border-slate-300 p-2"/>
        </label>
        <button type="button" className="font-semibold text-blue-700" disabled={maximum < entry.amount}
          onClick={() => setDraft(entry.amount)}>Seluruh pembayaran adalah pokok</button>
        {draft >= 0 && draft <= maximum ?
          <p>Bunga / biaya {money(entry.amount - draft)} · Sisa utang {money(balance + principal - draft)}. Saldo kas tetap.</p> :
          <p role="alert">Masukkan pokok dari Rp0 hingga {money(maximum)}.</p>}
        <button type="button" disabled={!(draft >= 0 && draft <= maximum) || draft === principal}
          className="rounded-lg bg-blue-700 px-3 py-2 font-semibold text-white disabled:opacity-50"
          onClick={() => { onSave(draft); setDraft(null); }}>Simpan koreksi</button>
        <button type="button" className="ml-3" onClick={() => setDraft(null)}>Batal</button>
      </div>)}
  </div>;
}

export function FinanceTool({ initialBook }: { initialBook: Book }) {
  const [store, setStore] = useState<FinanceStore | null>(null);
  const book = initialBook;
  const [section, setSection] = useState<FinanceSection>('overview');
  const [profileId, setProfileId] = useState('');
  const [month, setMonth] = useState(monthKey());
  const [periodMode, setPeriodMode] = useState<'month' | 'quarter' | 'year' | 'custom' | 'all'>('month');
  const [customStart, setCustomStart] = useState(`${monthKey()}-01`);
  const [customEnd, setCustomEnd] = useState(new Date().toISOString().slice(0, 10));
  const [reportCoa, setReportCoa] = useState('all');
  const [reportAccount, setReportAccount] = useState('all');
  const [kind, setKind] = useState<EntryKind>('expense');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('');
  const [amount, setAmount] = useState(0);
  const [account, setAccount] = useState('');
  const [destinationAccount, setDestinationAccount] = useState('');
  const [newAccountName, setNewAccountName] = useState('');
  const [openingBalance, setOpeningBalance] = useState(0);
  const [newAccountType, setNewAccountType] = useState<'cash' | 'credit_card' | 'loan'>('cash');
  const [dueDay, setDueDay] = useState(0);
  const [monthlyInstallment, setMonthlyInstallment] = useState(0);
  const [customPrincipal, setCustomPrincipal] = useState<number | null>(null);
  const interestOnly = kind === 'debt_payment' && category === 'Bunga / biaya';
  const principalAmount = interestOnly ? 0 : customPrincipal ?? amount;
  const [assetType, setAssetType] = useState<AssetType>('stock');
  const [symbol, setSymbol] = useState('');
  const [quantity, setQuantity] = useState(0);
  const [unitPrice, setUnitPrice] = useState(0);
  const [receipt, setReceipt] = useState<Receipt | undefined>();
  const [newProfileName, setNewProfileName] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [busyAction, setBusyAction] = useState('');
  const [saving, setSaving] = useState(false);
  const [includeReceipts, setIncludeReceipts] = useState(false);
  const [csvPreview, setCsvPreview] = useState<(FinanceCsvParseResult & { fileName: string }) | null>(null);
  const [csvBusy, setCsvBusy] = useState(false);
  const csvInputRef = useRef<HTMLInputElement>(null);
  const initialStore = useRef<FinanceStore | null>(null);
  const revision = useRef<string | null>(null);
  const pendingWrite = useRef(Promise.resolve());
  const [loadError, setLoadError] = useState(false);
  const [saveError, setSaveError] = useState('');

  useEffect(() => {
    let alive = true;
    void (async () => {
      let saved: StoredFinance | null = null;
      try {
        saved = await readStore();
        if (!alive) return;
        const initial = saved ? ensureLedgerAccounts(saved.value) : blankStore();
        initialStore.current = initial;
        revision.current = saved ? saved.updatedAt ?? '' : null;
        setStore(initial);
        setProfileId(initial.profiles[0]?.id ?? '');
      } catch {
        if (alive) setLoadError(true);
      }
    })();
    return () => { alive = false; };
  }, []);

  useLayoutEffect(() => {
    if (!store) return;
    if (store === initialStore.current) return;
    let active = true;
    setSaving(true);
    pendingWrite.current = pendingWrite.current.then(async () => {
      try {
        revision.current = await writeStore(store, revision.current);
        if (active) setSaveError('');
      } catch (error) {
        if (active) setSaveError(error instanceof StaleLedger
          ? 'Data telah berubah di tab lain. Perubahan di tab ini belum tersimpan. Unduh Cadangan JSON sebelum memuat ulang.'
          : 'Data belum tersimpan. Periksa ruang browser dan unduh Cadangan JSON.');
      } finally {
        if (active) setSaving(false);
      }
    });
    return () => { active = false; };
  }, [store]);

  const profile = store?.profiles.find((item) => item.id === profileId) ?? store?.profiles[0];
  const currentEntries = useMemo(() => (store?.entries ?? []).filter((entry) => entry.profileId === profile?.id && entry.book === book), [store?.entries, profile?.id, book]);
  const ledgerAccounts = useMemo(() => (store?.accounts ?? []).filter((item) => item.profileId === profile?.id && item.book === book), [store?.accounts, profile?.id, book]);
  const selectableSourceAccounts = kind === 'expense' ? ledgerAccounts.filter((item) => item.accountType !== 'loan') : ledgerAccounts.filter((item) => !item.accountType || item.accountType === 'cash');
  const activeAccount = selectableSourceAccounts.find((item) => item.id === account) ?? selectableSourceAccounts[0];
  const selectableDestinationAccounts = ledgerAccounts.filter((item) => item.id !== activeAccount?.id && (kind === 'transfer' ? !item.accountType || item.accountType === 'cash' : kind === 'borrow' || kind === 'debt_payment' ? item.accountType === 'credit_card' || item.accountType === 'loan' : true));
  const activeDestinationAccount = selectableDestinationAccounts.find((item) => item.id === destinationAccount) ?? selectableDestinationAccounts[0];
  const periodBounds = useMemo(() => {
    if (periodMode === 'all') return { start: '', end: '' };
    if (periodMode === 'custom') return { start: customStart, end: customEnd };
    const [year, monthNumber] = month.split('-').map(Number);
    if (periodMode === 'year') return { start: `${year}-01-01`, end: `${year}-12-31` };
    if (periodMode === 'quarter') { const qStart = Math.floor((monthNumber - 1) / 3) * 3; const first = new Date(year, qStart, 1); const last = new Date(year, qStart + 3, 0); return { start: dateKey(first), end: dateKey(last) }; }
    const first = new Date(year, monthNumber - 1, 1); const last = new Date(year, monthNumber, 0); return { start: dateKey(first), end: dateKey(last) };
  }, [periodMode, month, customStart, customEnd]);
  const periodLabel = periodMode === 'all' ? 'Semua tanggal' : periodMode === 'custom' ? `${periodBounds.start} – ${periodBounds.end}` : periodMode === 'quarter' ? `Kuartal ${Math.floor((Number(month.slice(5, 7)) - 1) / 3) + 1} ${month.slice(0, 4)}` : periodMode === 'year' ? month.slice(0, 4) : monthLabel(month);
  const monthEntries = useMemo(() => currentEntries.filter((entry) => (!periodBounds.start || entry.date >= periodBounds.start) && (!periodBounds.end || entry.date <= periodBounds.end)).sort((a, b) => b.date.localeCompare(a.date)), [currentEntries, periodBounds]);
  const reportAccountLabel = reportAccount === 'all' ? 'Semua rekening' : ledgerAccounts.find((item) => item.id === reportAccount)?.name ?? 'Rekening terpilih';
  const entriesForReportAccount = useMemo(() => reportAccount === 'all' ? monthEntries : monthEntries.filter((entry) => entry.accountId === reportAccount || entry.destinationAccountId === reportAccount), [monthEntries, reportAccount]);
  const reportCategories = useMemo(() => [...new Set(entriesForReportAccount.map((entry) => entry.kind === 'debt_payment' ? 'Bunga / biaya cicilan' : entry.category).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'id')), [entriesForReportAccount]);
  const reportEntries = useMemo(() => reportCoa === 'all' ? entriesForReportAccount : entriesForReportAccount.filter((entry) => (entry.kind === 'debt_payment' ? 'Bunga / biaya cicilan' : entry.category) === reportCoa), [entriesForReportAccount, reportCoa]);
  const reportIncome = useMemo(() => reportEntries.filter((item) => item.kind === 'income').reduce((sum, item) => sum + item.amount, 0), [reportEntries]);
  const reportExpenses = useMemo(() => reportEntries.reduce((sum, item) => sum + (item.kind === 'expense' ? item.amount : item.kind === 'debt_payment' ? Math.max(0, item.amount - (item.principalAmount ?? item.amount)) : 0), 0), [reportEntries]);
  const reportExpenseGroups = useMemo(() => reportEntries.reduce<{ name: string; value: number }[]>((groups, entry) => { const value = entry.kind === 'expense' ? entry.amount : entry.kind === 'debt_payment' ? Math.max(0, entry.amount - (entry.principalAmount ?? entry.amount)) : 0; if (value) { const name = entry.kind === 'debt_payment' ? 'Bunga / biaya cicilan' : entry.category; const existing = groups.find((item) => item.name === name); if (existing) existing.value += value; else groups.push({ name, value }); } return groups; }, []).sort((a, b) => b.value - a.value), [reportEntries]);
  const income = useMemo(() => monthEntries.filter((item) => item.kind === 'income').reduce((sum, item) => sum + item.amount, 0), [monthEntries]);
  const expenses = useMemo(() => monthEntries.reduce((sum, item) => sum + (item.kind === 'expense' ? item.amount : item.kind === 'debt_payment' ? Math.max(0, item.amount - (item.principalAmount ?? item.amount)) : 0), 0), [monthEntries]);
  const accountBalances = useMemo(() => balances(ledgerAccounts, currentEntries), [ledgerAccounts, currentEntries]);
  const allCash = useMemo(() => accountBalances.filter((item) => !item.accountType || item.accountType === 'cash').reduce((sum, item) => sum + item.balance, 0), [accountBalances]);
  const reportAccountBalances = useMemo(() => reportAccount === 'all' ? accountBalances : accountBalances.filter((item) => item.id === reportAccount), [accountBalances, reportAccount]);
  const reportAccountBalance = reportAccount === 'all' ? allCash : reportAccountBalances[0]?.balance ?? 0;
  const totalLiabilities = useMemo(() => accountBalances.filter((item) => item.accountType === 'credit_card' || item.accountType === 'loan').reduce((sum, item) => sum + item.balance, 0), [accountBalances]);
  const categories = book === 'personal' ? PERSONAL_CATEGORIES : BUSINESS_CATEGORIES;
  const visibleEntryKinds = section === 'debts' ? ENTRY_KINDS.filter((item) => item.value === 'expense' || item.value === 'borrow' || item.value === 'debt_payment') : ENTRY_KINDS;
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
  const reportProfit = useMemo(() => reportIncome - reportExpenses + reportEntries.filter((entry) => entry.kind === 'sell').reduce((sum, entry) => sum + entry.amount - (costBySale.get(entry.id) ?? 0), 0), [reportIncome, reportExpenses, reportEntries, costBySale]);

  const holdings = useMemo(() => portfolioPositions(currentEntries), [currentEntries]);
  const investmentValue = useMemo(() => holdings.reduce((sum, holding) => sum + holding.quantity * (store?.quotes[holding.key]?.price ?? (holding.cost / Math.max(holding.quantity, 1e-9))), 0), [holdings, store?.quotes]);
  const netWorth = allCash + investmentValue - totalLiabilities;
  const realizedGain = useMemo(() => monthEntries.filter((entry) => entry.kind === 'sell').reduce((sum, entry) => sum + entry.amount - (costBySale.get(entry.id) ?? 0), 0), [monthEntries, costBySale]);
  const cashMovement = useMemo(() => monthEntries.reduce((sum, entry) => {
    const sourceIsCash = !ledgerAccounts.find((item) => item.id === entry.accountId)?.accountType || ledgerAccounts.find((item) => item.id === entry.accountId)?.accountType === 'cash';
    if (entry.kind === 'income' || entry.kind === 'sell' || entry.kind === 'borrow') return sum + entry.amount;
    if (entry.kind === 'expense') return sum - (sourceIsCash ? entry.amount : 0);
    if (entry.kind === 'buy' || entry.kind === 'debt_payment') return sum - entry.amount;
    return sum;
  }, 0), [monthEntries, ledgerAccounts]);
  const profit = book === 'personal' ? cashMovement : income - expenses + realizedGain;
  const expenseGroups = useMemo(() => {
    const groups = new Map<string, number>();
    monthEntries.forEach((entry) => { const expense = entry.kind === 'expense' ? entry.amount : entry.kind === 'debt_payment' ? Math.max(0, entry.amount - (entry.principalAmount ?? entry.amount)) : 0; if (expense) { const categoryName = entry.kind === 'debt_payment' ? 'Bunga / biaya cicilan' : entry.category; groups.set(categoryName, (groups.get(categoryName) ?? 0) + expense); } });
    return [...groups.entries()].map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);
  }, [monthEntries]);
  const largestExpense = useMemo(() => monthEntries.filter((entry) => entry.kind === 'expense').sort((a, b) => b.amount - a.amount)[0], [monthEntries]);
  const monthlyTrend = useMemo(() => {
    const anchor = periodBounds.end || new Date().toISOString().slice(0, 10);
    const [year, monthNumber] = anchor.slice(0, 7).split('-').map(Number);
    return Array.from({ length: 6 }, (_, index) => {
      const date = new Date(year, monthNumber - 1 + index - 5, 1); const key = monthKey(date); const items = currentEntries.filter((entry) => entry.date.startsWith(key));
      return { key, label: new Intl.DateTimeFormat('id-ID', { month: 'short' }).format(date), income: items.filter((entry) => entry.kind === 'income').reduce((sum, entry) => sum + entry.amount, 0), expense: items.reduce((sum, entry) => sum + (entry.kind === 'expense' ? entry.amount : entry.kind === 'debt_payment' ? Math.max(0, entry.amount - (entry.principalAmount ?? entry.amount)) : 0), 0) };
    });
  }, [currentEntries, periodBounds.end]);
  const analysisTrend = useMemo(() => {
    const allDates = monthEntries.map((entry) => entry.date).sort();
    const startKey = periodBounds.start || allDates[allDates.length - 1] || `${month}-01`;
    const endKey = periodBounds.end || allDates[0] || dateKey(new Date());
    const start = new Date(`${startKey}T12:00:00`); const end = new Date(`${endKey}T12:00:00`);
    if (!Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime()) || start > end) return [];
    const dayCount = Math.floor((end.getTime() - start.getTime()) / 86400000) + 1;
    const daily = periodMode === 'month' || (periodMode === 'custom' && dayCount <= 45);
    const keys: Array<{ key: string; label: string }> = [];
    if (daily) {
      for (let day = new Date(start); day <= end; day.setDate(day.getDate() + 1)) {
        const key = dateKey(day); keys.push({ key, label: new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short' }).format(day) });
      }
    } else {
      const cursor = new Date(start.getFullYear(), start.getMonth(), 1);
      const last = new Date(end.getFullYear(), end.getMonth(), 1);
      while (cursor <= last) { const key = monthKey(cursor); keys.push({ key, label: new Intl.DateTimeFormat('id-ID', { month: 'short', year: '2-digit' }).format(cursor) }); cursor.setMonth(cursor.getMonth() + 1); }
    }
    return keys.map(({ key, label }) => {
      const items = monthEntries.filter((entry) => daily ? entry.date === key : entry.date.startsWith(key));
      return { key, label, income: items.filter((entry) => entry.kind === 'income').reduce((sum, entry) => sum + entry.amount, 0), expense: items.reduce((sum, entry) => sum + (entry.kind === 'expense' ? entry.amount : entry.kind === 'debt_payment' ? Math.max(0, entry.amount - (entry.principalAmount ?? entry.amount)) : 0), 0) };
    });
  }, [monthEntries, periodBounds, periodMode, month]);
  const analysisIsDaily = periodMode === 'month' || (periodMode === 'custom' && Number.isFinite(new Date(`${periodBounds.start}T12:00:00`).getTime()) && Number.isFinite(new Date(`${periodBounds.end}T12:00:00`).getTime()) && (new Date(`${periodBounds.end}T12:00:00`).getTime() - new Date(`${periodBounds.start}T12:00:00`).getTime()) / 86400000 + 1 <= 45);
  const trendMax = Math.max(1, ...analysisTrend.flatMap((item) => [item.income, item.expense]));

  useEffect(() => { if (ledgerAccounts.length) { setAccount((current) => ledgerAccounts.some((item) => item.id === current) ? current : ledgerAccounts[0].id); setDestinationAccount((current) => ledgerAccounts.some((item) => item.id === current) ? current : (ledgerAccounts[1]?.id ?? '')); setReportAccount((current) => current === 'all' || ledgerAccounts.some((item) => item.id === current) ? current : 'all'); } }, [profile?.id, book, ledgerAccounts.length]);
  useEffect(() => { setCategory((current) => categories[kind].includes(current) ? current : categories[kind][0]); }, [book, kind]);
  useEffect(() => { if (kind === 'buy' || kind === 'sell') setAmount(quantity * unitPrice); setCustomPrincipal(null); }, [kind]);
  useEffect(() => { if (section === 'debts' && kind !== 'expense' && kind !== 'borrow' && kind !== 'debt_payment') setKind('debt_payment'); if (section === 'transactions' && (kind === 'borrow' || kind === 'debt_payment')) setKind('expense'); }, [section]);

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
    if (openingBalance < 0) { setNotice('Saldo awal harus nol atau lebih. Untuk akun utang, masukkan jumlah yang masih terutang sebagai angka positif.'); return; }
    if (ledgerAccounts.some((item) => item.name.toLocaleLowerCase() === name.toLocaleLowerCase())) { setNotice('Nama rekening ini sudah ada di profil.'); return; }
    const created: LedgerAccount = { id: crypto.randomUUID(), profileId: profile.id, book, name, openingBalance, accountType: newAccountType, ...(newAccountType !== 'cash' && dueDay > 0 ? { dueDay } : {}), ...(newAccountType !== 'cash' && monthlyInstallment > 0 ? { monthlyInstallment } : {}) };
    setStore({ ...store, accounts: [...(store.accounts ?? []), created] }); setAccount(created.id); setNewAccountName(''); setOpeningBalance(0); setNewAccountType('cash'); setDueDay(0); setMonthlyInstallment(0); setNotice(`${newAccountType === 'cash' ? 'Rekening' : newAccountType === 'credit_card' ? 'Kartu kredit' : 'Utang'} ${name} ditambahkan.`);
  };
  const removeAccount = (id: string) => {
    if (!store) return;
    const target = ledgerAccounts.find((item) => item.id === id);
    if (!target) return;
    if (['Kas', 'Bank', 'E-wallet'].includes(target.name)) { setNotice('Akun bawaan tidak bisa dihapus karena dibuat otomatis untuk setiap profil.'); return; }
    if (store.entries.some((entry) => entry.accountId === id || entry.destinationAccountId === id)) { setNotice('Rekening ini masih dipakai transaksi. Hapus atau pindahkan transaksi terkait terlebih dahulu.'); return; }
    if (!window.confirm(`Hapus rekening “${target.name}”?`)) return;
    setStore({ ...store, accounts: (store.accounts ?? []).filter((item) => item.id !== id) });
    if (account === id) setAccount('');
    if (destinationAccount === id) setDestinationAccount('');
    setNotice(`Rekening ${target.name} dihapus.`);
  };

  const addEntry = () => {
    if (!store || !profile || amount <= 0 || !description.trim()) { setNotice('Isi keterangan dan nominal lebih dari nol.'); return; }
    if (!activeAccount) { setNotice('Tambahkan atau pilih rekening terlebih dahulu.'); return; }
    const destinationIsLiability = activeDestinationAccount?.accountType === 'credit_card' || activeDestinationAccount?.accountType === 'loan';
    if (kind === 'expense' && activeAccount.accountType === 'loan') { setNotice('Pilih rekening kas atau kartu kredit untuk mencatat pengeluaran.'); return; }
    if (['income', 'buy', 'sell', 'transfer', 'borrow', 'debt_payment'].includes(kind) && activeAccount.accountType && activeAccount.accountType !== 'cash') { setNotice('Pilih rekening kas atau bank untuk transaksi ini.'); return; }
    if (kind === 'transfer' && (!activeDestinationAccount || activeDestinationAccount.accountType === 'credit_card' || activeDestinationAccount.accountType === 'loan')) { setNotice('Transfer biasa harus menuju rekening kas/bank lain.'); return; }
    if (kind === 'borrow' && (!activeDestinationAccount || !destinationIsLiability)) { setNotice('Pilih rekening utang atau kartu kredit sebagai kewajiban pinjaman.'); return; }
    if (kind === 'debt_payment' && (!activeDestinationAccount || !destinationIsLiability)) { setNotice('Pilih kartu kredit atau rekening utang yang dibayar.'); return; }
    if (kind === 'debt_payment' && !interestOnly && principalAmount === 0) {
      setNotice('Isi bagian pokok, atau pilih kategori Bunga / biaya jika tidak ada pelunasan pokok.');
      return;
    }
    if (kind === 'debt_payment' && (principalAmount < 0 || principalAmount > amount)) { setNotice('Bagian pokok tidak boleh negatif atau melebihi total pembayaran.'); return; }
    if (kind === 'debt_payment' && principalAmount > (accountBalances.find((item) => item.id === activeDestinationAccount?.id)?.balance ?? 0)) { setNotice('Bagian pokok melebihi saldo utang yang tercatat. Periksa saldo awal dan transaksi pembayaran sebelumnya.'); return; }
    if ((kind === 'buy' || kind === 'sell') && (quantity <= 0 || unitPrice <= 0 || (assetType !== 'gold' && !symbol.trim()))) { setNotice('Isi nama/kode aset, jumlah unit, dan harga per unit.'); return; }
    if (kind === 'sell') { const key = `${assetType}-${assetType === 'gold' ? 'GOLD' : symbol.trim().toUpperCase()}`; const position = holdings.find((item) => item.key === key); if (!position || quantity > position.quantity) { setNotice('Jumlah jual melebihi aset yang tercatat di profil ini.'); return; } }
    const entry: Entry = { id: crypto.randomUUID(), profileId: profile.id, book, date, kind, description: description.trim(), category, amount, account: activeAccount.name, accountId: activeAccount.id, ...(kind === 'transfer' || kind === 'borrow' || kind === 'debt_payment' ? { destinationAccountId: activeDestinationAccount?.id } : {}), ...(kind === 'debt_payment' ? { principalAmount } : {}), ...(kind === 'buy' || kind === 'sell' ? { assetType, symbol: assetType === 'gold' ? 'GOLD' : symbol.trim().toUpperCase(), quantity, unitPrice } : {}), ...(receipt ? { receipt } : {}) };
    setStore({ ...store, entries: [entry, ...store.entries] }); setDescription(''); setAmount(0); setCustomPrincipal(null); setQuantity(0); setUnitPrice(0); setReceipt(undefined); setNotice('Catatan ditambahkan dan disimpan lokal.');
  };

  const correctPrincipal = (entry: Entry, principal: number) => {
    const debt = accountBalances.find(item => item.id === entry.destinationAccountId);
    if (!store || !debt || entry.kind !== 'debt_payment' || !Number.isFinite(principal)
      || principal < 0 || principal > entry.amount || principal > debt.balance + (entry.principalAmount ?? entry.amount)) return;
    const category = principal === 0 ? 'Bunga / biaya' : 'Pokok cicilan';
    setStore({ ...store, entries: store.entries.map(item => item === entry ? { ...item, principalAmount: principal, category } : item) });
    setNotice('Pembagian pokok dan bunga diperbarui. Saldo kas tetap.');
  };

  const removeEntry = (id: string) => { if (!store || !window.confirm('Hapus catatan ini?')) return; setStore({ ...store, entries: store.entries.filter((item) => item.id !== id) }); };

  const previewCsvImport = async (file?: File) => {
    if (!file || !store || !profile) return;
    setCsvPreview(null);
    if (!file.name.toLowerCase().endsWith('.csv') && file.type !== 'text/csv') { setNotice('Pilih file CSV.'); return; }
    if (file.size > 5 * 1024 * 1024) { setNotice('Ukuran file CSV maksimal 5 MB.'); return; }
    setCsvBusy(true);
    try {
      const previewStore = ensureLedgerAccounts(store);
      const previewAccounts = (previewStore.accounts ?? []).filter((item) => item.profileId === profile.id && item.book === book);
      const result = parseFinanceCsv(file.size ? await file.text() : '', previewAccounts, activeAccount?.id ?? previewAccounts.find((item) => !item.accountType || item.accountType === 'cash')?.id);
      setCsvPreview({ ...result, fileName: file.name });
      setNotice(result.fatalError ? result.fatalError : `${result.rows.length} baris siap diperiksa. Belum ada transaksi yang disimpan.`);
    } catch {
      setNotice('File CSV tidak dapat dibaca. Pastikan file menggunakan format CSV teks.');
    } finally {
      setCsvBusy(false);
      if (csvInputRef.current) csvInputRef.current.value = '';
    }
  };

  const importCsvRows = () => {
    if (!store || !profile || !csvPreview || csvPreview.fatalError || !csvPreview.rows.length) return;
    const migratedStore = ensureLedgerAccounts(store);
    const importAccounts = (migratedStore.accounts ?? []).filter((item) => item.profileId === profile.id && item.book === book);
    const seen = new Set(migratedStore.entries.map(financeCsvEntryKey));
    const imported: Entry[] = [];
    let duplicates = 0;
    for (const row of csvPreview.rows) {
      const account = importAccounts.find((item) => item.name.toLocaleLowerCase() === row.account.toLocaleLowerCase() && (!item.accountType || item.accountType === 'cash'));
      if (!account) continue;
      const entry: Entry = {
        id: crypto.randomUUID(), profileId: profile.id, book, date: row.date, kind: row.kind,
        description: row.description, category: row.category, amount: row.amount,
        account: account.name, accountId: account.id,
      };
      const key = financeCsvEntryKey(entry);
      if (seen.has(key)) { duplicates += 1; continue; }
      seen.add(key);
      imported.push(entry);
    }
    if (imported.length) setStore({ ...migratedStore, entries: [...imported.reverse(), ...migratedStore.entries] });
    setCsvPreview(null);
    setNotice(`${imported.length} transaksi diimpor.${duplicates ? ` ${duplicates} duplikat dilewati.` : ''} Data tetap tersimpan lokal.`);
  };

  const downloadFinanceCsvTemplate = () => saveBlob(
    new Blob([FINANCE_CSV_TEMPLATE], { type: 'text/csv;charset=utf-8' }),
    `template-transaksi-${book}.csv`,
  );

  const uploadReceipt = async (file?: File) => {
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'application/pdf'].includes(file.type)) { setNotice('Bon harus berupa JPG, PNG, atau PDF.'); return; }
    if (file.size > 12 * 1024 * 1024) { setNotice('Ukuran bon maksimal 12 MB.'); return; }
    try { setReceipt({ name: file.name, type: file.type, data: await readAsDataUrl(file) }); setNotice('Bon siap dilampirkan ke transaksi.'); }
    catch { setNotice('Bon gagal dibaca. Coba file lain.'); }
  };

  const refreshPrices = async () => {
    if (!store || !holdings.length) { setNotice('Tambahkan pembelian aset terlebih dahulu.'); return; }
    setBusy(true); setBusyAction('Memuat harga aset…'); setNotice('Mengambil harga referensi…'); const nextQuotes = { ...store.quotes }; const failures: string[] = [];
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
    setStore({ ...store, quotes: nextQuotes }); setBusy(false); setBusyAction('');
    setNotice(failures.length ? `Sebagian harga tidak berhasil dimuat (${failures.join(', ')}). Kamu tetap bisa memasukkan harga manual.` : 'Harga referensi diperbarui. Cek waktu dan sumber sebelum digunakan.');
  };

  const makeReport = async () => {
    if (!store || !profile) return;
    setBusy(true); setBusyAction('Menyusun laporan PDF…');
    try {
      const pdf = await PDFDocument.create(); const font = await pdf.embedFont(StandardFonts.Helvetica); const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
      const W = 595; const H = 842; const margin = 38;
      const navy = rgb(0.055, 0.09, 0.16); const blue = rgb(0.16, 0.36, 0.82); const paleBlue = rgb(0.92, 0.95, 1); const slate = rgb(0.29, 0.34, 0.42); const muted = rgb(0.43, 0.48, 0.56); const line = rgb(0.88, 0.90, 0.93); const rose = rgb(0.86, 0.23, 0.34); const green = rgb(0.08, 0.55, 0.38); const white = rgb(1, 1, 1);
      const clean = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\x20-\x7E]/g, '?');
      const fit = (value: string, size: number, maxWidth: number, strong = false) => { const selected = strong ? bold : font; let result = clean(value); while (result.length && selected.widthOfTextAtSize(result, size) > maxWidth) result = `${result.slice(0, -2)}...`; return result; };
      const text = (page: PDFPage, value: string, x: number, y: number, size = 9, color = navy, strong = false, maxWidth = W - 2 * margin) => page.drawText(fit(value, size, maxWidth, strong), { x, y, size, font: strong ? bold : font, color });
      const header = (page: PDFPage, title: string, subtitle: string) => { page.drawRectangle({ x: 0, y: 0, width: W, height: H, color: white }); page.drawRectangle({ x: 0, y: H - 76, width: W, height: 76, color: navy }); text(page, title, margin, H - 37, 18, white, true, W - 2 * margin); text(page, subtitle, margin, H - 58, 9, rgb(0.78, 0.84, 0.94), false); page.drawLine({ start: { x: margin, y: 31 }, end: { x: W - margin, y: 31 }, thickness: 0.7, color: line }); };
      const title = book === 'personal' ? 'LAPORAN KEUANGAN PRIBADI' : 'LAPORAN KEUANGAN PERUSAHAAN';
      const subtitle = `${book === 'personal' ? profile.name : profile.businessName || profile.name}  |  ${periodLabel}  |  ${reportAccountLabel}${reportCoa !== 'all' ? `  |  COA: ${reportCoa}` : ''}  |  Dibuat ${new Intl.DateTimeFormat('id-ID', { dateStyle: 'long' }).format(new Date())}`;

      // Cover page: quick financial picture and two native vector charts.
      let page = pdf.addPage([W, H]);
      page.drawRectangle({ x: 0, y: 0, width: W, height: H, color: rgb(0.975, 0.98, 0.99) });
      page.drawRectangle({ x: 0, y: 714, width: W, height: 128, color: navy });
      text(page, book === 'personal' ? 'LAPORAN FINANSIAL PERSONAL' : 'LAPORAN FINANSIAL PERUSAHAAN', margin, 796, 9, rgb(0.64, 0.76, 1), true);
      text(page, book === 'personal' ? profile.name : profile.businessName || profile.name, margin, 764, 23, white, true, W - 2 * margin);
      text(page, `${periodLabel} · ${reportAccountLabel}${reportCoa !== 'all' ? ` · ${reportCoa}` : ''}`, margin, 739, 11, rgb(0.84, 0.88, 0.95), false);
      const cards = [
        { label: book === 'personal' ? 'PEMASUKAN' : 'PENDAPATAN', value: reportIncome, color: green },
        { label: book === 'personal' ? 'PENGELUARAN' : 'BEBAN', value: reportExpenses, color: rose },
        { label: reportCoa === 'all' ? 'HASIL PERIODE' : `HASIL ${reportCoa.toLocaleUpperCase('id')}`, value: reportProfit, color: reportProfit >= 0 ? blue : rose },
        { label: reportAccount === 'all' ? 'SALDO KAS & BANK' : `SALDO ${reportAccountLabel.toLocaleUpperCase('id')}`, value: reportAccountBalance, color: navy },
        { label: 'TOTAL INVESTASI', value: investmentValue, color: blue },
        { label: book === 'personal' ? 'KEKAYAAN BERSIH' : 'ASET BERSIH', value: netWorth, color: navy },
      ];
      const cardW = (W - margin * 2 - 12) / 2; const cardH = 55; const cardYs = [640, 576, 512];
      cards.forEach((item, index) => { const col = index % 2; const row = Math.floor(index / 2); const x = margin + col * (cardW + 12); const y = cardYs[row]; page.drawRectangle({ x, y, width: cardW, height: cardH, color: white, borderColor: line, borderWidth: 0.8 }); page.drawRectangle({ x, y, width: 4, height: cardH, color: item.color }); text(page, item.label, x + 13, y + 37, 7.2, muted, true, cardW - 24); text(page, money(item.value), x + 13, y + 14, 14, navy, true, cardW - 24); });

      const trendBox = { x: margin, y: 298, width: W - 2 * margin, height: 196 };
      page.drawRectangle({ ...trendBox, color: white, borderColor: line, borderWidth: 0.8 });
      text(page, 'TREN PEMASUKAN DAN PENGELUARAN', margin + 14, 474, 9, navy, true);
      text(page, 'Pergerakan enam bulan hingga periode laporan', margin + 14, 458, 7.5, muted);
      page.drawRectangle({ x: margin + 15, y: 441, width: 7, height: 7, color: blue }); text(page, book === 'personal' ? 'Pemasukan' : 'Pendapatan', margin + 27, 440, 7, slate, false, 65);
      page.drawRectangle({ x: margin + 106, y: 441, width: 7, height: 7, color: rose }); text(page, book === 'personal' ? 'Pengeluaran' : 'Beban', margin + 118, 440, 7, slate, false, 65);
      const chartLeft = margin + 22; const chartBottom = 329; const chartHeight = 85; const groupWidth = (W - 2 * margin - 40) / 6; const chartMax = Math.max(1, ...monthlyTrend.flatMap((item) => [item.income, item.expense]));
      page.drawLine({ start: { x: chartLeft, y: chartBottom }, end: { x: W - margin - 14, y: chartBottom }, thickness: 0.7, color: line });
      monthlyTrend.forEach((item, index) => { const baseX = chartLeft + index * groupWidth + groupWidth * 0.18; const barW = Math.min(17, groupWidth * 0.27); const firstH = item.income / chartMax * chartHeight; const secondH = item.expense / chartMax * chartHeight; page.drawRectangle({ x: baseX, y: chartBottom, width: barW, height: Math.max(1, firstH), color: blue }); page.drawRectangle({ x: baseX + barW + 4, y: chartBottom, width: barW, height: Math.max(1, secondH), color: rose }); text(page, item.label, baseX - 2, chartBottom - 14, 6.8, muted, false, groupWidth); });

      const catBox = { x: margin, y: 62, width: W - 2 * margin, height: 218 };
      page.drawRectangle({ ...catBox, color: white, borderColor: line, borderWidth: 0.8 });
      text(page, book === 'personal' ? 'KE MANA UANG PALING BANYAK KELUAR?' : 'RINCIAN BEBAN OPERASIONAL', margin + 14, 258, 9, navy, true);
      text(page, `Kategori teratas pada ${periodLabel}`,  margin + 14, 242, 7.5, muted);
      const topCategories = reportExpenseGroups.slice(0, 5); const maxCategory = Math.max(1, ...topCategories.map((item) => item.value));
      if (!topCategories.length) text(page, 'Belum ada pengeluaran atau beban pada periode ini.', margin + 14, 210, 9, muted);
      topCategories.forEach((item, index) => { const y = 208 - index * 32; text(page, item.name, margin + 14, y + 8, 7.5, slate, true, 125); page.drawRectangle({ x: margin + 147, y: y + 5, width: 245, height: 9, color: rgb(0.94, 0.95, 0.97) }); page.drawRectangle({ x: margin + 147, y: y + 5, width: 245 * item.value / maxCategory, height: 9, color: rose }); text(page, money(item.value), margin + 402, y + 6, 7.5, navy, true, 105); });
      text(page, `Total utang / kartu: ${money(totalLiabilities)}     |     Kekayaan bersih: ${money(netWorth)}`, margin + 14, 76, 8, slate, true, W - 2 * margin - 28);

      // Detail page: per-account balances, then transactions or double-entry journal.
      let detailPage = pdf.addPage([W, H]); header(detailPage, 'RINCIAN DAN POSISI AKUN', subtitle); let y = 742;
      const detailHeading = (target: PDFPage, label: string, top: number) => { target.drawRectangle({ x: margin, y: top - 7, width: W - 2 * margin, height: 23, color: paleBlue }); text(target, label, margin + 9, top, 8, navy, true); };
      detailHeading(detailPage, 'SALDO REKENING DAN KEWAJIBAN', y); y -= 28;
      const drawAccountHeader = (target: PDFPage, top: number) => { text(target, 'AKUN', margin + 7, top, 7, muted, true, 215); text(target, 'JENIS', margin + 230, top, 7, muted, true, 90); text(target, 'SALDO', W - margin - 105, top, 7, muted, true, 95); };
      drawAccountHeader(detailPage, y); y -= 14;
      for (const item of reportAccountBalances) {
        if (y < 80) { detailPage = pdf.addPage([W, H]); header(detailPage, 'RINCIAN DAN POSISI AKUN', subtitle); y = 755; drawAccountHeader(detailPage, y); y -= 14; }
        const liability = item.accountType === 'credit_card' || item.accountType === 'loan';
        detailPage.drawLine({ start: { x: margin, y: y - 5 }, end: { x: W - margin, y: y - 5 }, thickness: 0.4, color: line });
        text(detailPage, item.name, margin + 7, y, 8, navy, true, 215); text(detailPage, liability ? (item.accountType === 'credit_card' ? 'Kartu kredit' : 'Pinjaman') : 'Kas / bank', margin + 230, y, 7.5, muted, false, 90); text(detailPage, `${money(item.balance)}${liability ? ' terutang' : ''}`, W - margin - 105, y, 8, liability ? rose : navy, true, 105); y -= 21;
      }
      y -= 4; detailHeading(detailPage, 'PORTOFOLIO INVESTASI', y); y -= 21;
      const drawHoldingHeader = (target: PDFPage, top: number) => { text(target, 'ASET', margin + 7, top, 7, muted, true, 190); text(target, 'JUMLAH / UNIT', margin + 205, top, 7, muted, true, 125); text(target, 'NILAI TERCATAT', W - margin - 115, top, 7, muted, true, 105); };
      drawHoldingHeader(detailPage, y); y -= 14;
      if (!holdings.length) { text(detailPage, 'Belum ada posisi investasi yang dicatat.', margin + 7, y, 7.5, muted); y -= 20; }
      for (const holding of holdings) {
        if (y < 80) { detailPage = pdf.addPage([W, H]); header(detailPage, 'PORTOFOLIO INVESTASI', subtitle); y = 755; drawHoldingHeader(detailPage, y); y -= 14; }
        const value = holding.quantity * (store.quotes[holding.key]?.price ?? (holding.cost / Math.max(holding.quantity, 1e-9)));
        const unit = holding.assetType === 'gold' ? 'gram' : holding.assetType === 'stock' ? 'lembar' : 'unit';
        text(detailPage, holding.label, margin + 7, y, 8, navy, true, 190); text(detailPage, `${holding.quantity.toLocaleString('id-ID', { maximumFractionDigits: 4 })} ${unit}`, margin + 205, y, 7.5, slate, false, 125); text(detailPage, money(value), W - margin - 115, y, 8, navy, true, 105); detailPage.drawLine({ start: { x: margin, y: y - 5 }, end: { x: W - margin, y: y - 5 }, thickness: 0.4, color: line }); y -= 21;
      }
      if (y < 145) { detailPage = pdf.addPage([W, H]); header(detailPage, 'RINCIAN TRANSAKSI', subtitle); y = 755; }
      y -= 9; const companyJournal = book === 'business';
      const drawTableHeader = (target: PDFPage, top: number) => {
        detailHeading(target, companyJournal ? 'JURNAL UMUM - DEBIT DAN KREDIT' : 'DAFTAR TRANSAKSI', top + 5);
        const hy = top - 18;
        if (companyJournal) { text(target, 'TANGGAL / KETERANGAN', margin + 4, hy, 6.4, muted, true, 140); text(target, 'AKUN DEBIT', 184, hy, 6.4, muted, true, 100); text(target, 'NILAI', 287, hy, 6.4, muted, true, 60); text(target, 'AKUN KREDIT', 350, hy, 6.4, muted, true, 100); text(target, 'NILAI', 453, hy, 6.4, muted, true, 80); }
        else { text(target, 'TANGGAL', margin + 4, hy, 6.5, muted, true, 48); text(target, 'KETERANGAN', 91, hy, 6.5, muted, true, 195); text(target, 'KATEGORI / AKUN', 290, hy, 6.5, muted, true, 134); text(target, 'NOMINAL', 440, hy, 6.5, muted, true, 80); }
        return hy - 10;
      };
      y = drawTableHeader(detailPage, y);
      let totalDebits = 0; let totalCredits = 0;
      let renderedEntries = 0;
      for (const entry of [...reportEntries].reverse()) {
        const accountName = ledgerAccounts.find((item) => item.id === entry.accountId)?.name ?? entry.account;
        const destinationName = ledgerAccounts.find((item) => item.id === entry.destinationAccountId)?.name ?? 'Akun tujuan';
        let debits: { account: string; amount: number }[] = []; let credits: { account: string; amount: number }[] = [];
        if (entry.kind === 'income') { debits = [{ account: accountName, amount: entry.amount }]; credits = [{ account: `Pendapatan - ${entry.category}`, amount: entry.amount }]; }
        if (entry.kind === 'expense') { debits = [{ account: `Beban - ${entry.category}`, amount: entry.amount }]; credits = [{ account: accountName, amount: entry.amount }]; }
        if (entry.kind === 'buy') { debits = [{ account: `Aset - ${entry.symbol}`, amount: entry.amount }]; credits = [{ account: accountName, amount: entry.amount }]; }
        if (entry.kind === 'sell') { const cost = costBySale.get(entry.id) ?? 0; debits = [{ account: accountName, amount: entry.amount }]; credits = [{ account: `Aset - ${entry.symbol}`, amount: cost }]; if (entry.amount > cost) credits.push({ account: 'Laba jual aset', amount: entry.amount - cost }); else if (cost > entry.amount) debits.push({ account: 'Rugi jual aset', amount: cost - entry.amount }); }
        if (entry.kind === 'transfer') { debits = [{ account: destinationName, amount: entry.amount }]; credits = [{ account: accountName, amount: entry.amount }]; }
        if (entry.kind === 'borrow') { debits = [{ account: accountName, amount: entry.amount }]; credits = [{ account: `Utang - ${destinationName}`, amount: entry.amount }]; }
        if (entry.kind === 'debt_payment') { const principal = entry.principalAmount ?? entry.amount; debits = [{ account: `Utang - ${destinationName}`, amount: principal }]; if (entry.amount > principal) debits.push({ account: 'Bunga / biaya', amount: entry.amount - principal }); credits = [{ account: accountName, amount: entry.amount }]; }
        totalDebits += debits.reduce((sum, item) => sum + item.amount, 0); totalCredits += credits.reduce((sum, item) => sum + item.amount, 0);
        const lines = companyJournal ? Math.max(1, debits.length, credits.length) : 1; const rowHeight = companyJournal ? 18 * lines + 17 : 29;
        if (y - rowHeight < 52) { detailPage = pdf.addPage([W, H]); header(detailPage, 'RINCIAN TRANSAKSI', subtitle); y = drawTableHeader(detailPage, 755); }
        if (companyJournal) {
          text(detailPage, entry.date, margin + 4, y + 7, 6.2, muted, true, 140); text(detailPage, entry.description, margin + 4, y - 4, 7, navy, true, 140);
          for (let index = 0; index < lines; index += 1) { const rowY = y - 4 - index * 18; const debit = debits[index]; const credit = credits[index]; if (debit) { text(detailPage, debit.account, 184, rowY, 6.6, slate, false, 100); text(detailPage, money(debit.amount), 287, rowY, 6.6, navy, true, 60); } if (credit) { text(detailPage, credit.account, 350, rowY, 6.6, slate, false, 100); text(detailPage, money(credit.amount), 453, rowY, 6.6, navy, true, 80); } }
        } else {
          const accountLabel = entry.kind === 'transfer' || entry.kind === 'borrow' || entry.kind === 'debt_payment' ? `${accountName} -> ${destinationName}` : `${entry.category} / ${accountName}`;
          text(detailPage, entry.date, margin + 4, y - 4, 7, muted, false, 48); text(detailPage, entry.description, 91, y - 4, 7.2, navy, true, 190); text(detailPage, accountLabel, 290, y - 4, 6.8, slate, false, 140); text(detailPage, money(entry.amount), 440, y - 4, 7.2, entry.kind === 'income' || entry.kind === 'sell' || entry.kind === 'borrow' ? green : navy, true, 80);
        }
        detailPage.drawLine({ start: { x: margin, y: y - rowHeight + 4 }, end: { x: W - margin, y: y - rowHeight + 4 }, thickness: 0.35, color: line }); y -= rowHeight;
        renderedEntries += 1;
        if (renderedEntries % 30 === 0) { setBusyAction(`Menyusun transaksi ${renderedEntries} dari ${reportEntries.length}…`); await new Promise<void>((resolve) => window.setTimeout(resolve, 0)); }
      }
      if (companyJournal) { if (y < 94) { detailPage = pdf.addPage([W, H]); header(detailPage, 'RINGKASAN JURNAL', subtitle); y = 755; } page = detailPage; page.drawRectangle({ x: margin, y: y - 42, width: W - 2 * margin, height: 34, color: paleBlue }); text(page, `TOTAL DEBIT  ${money(totalDebits)}`, margin + 11, y - 29, 8, navy, true, 180); text(page, `TOTAL KREDIT  ${money(totalCredits)}`, margin + 205, y - 29, 8, navy, true, 180); text(page, Math.abs(totalDebits - totalCredits) < 0.01 ? 'SEIMBANG' : 'PERIKSA', W - margin - 75, y - 29, 7.5, Math.abs(totalDebits - totalCredits) < 0.01 ? green : rose, true, 65); }
      text(detailPage, `Total aset ${money(allCash + investmentValue)}  |  Total kewajiban ${money(totalLiabilities)}  |  Kekayaan bersih ${money(netWorth)}`, margin, 47, 7.5, slate, true);
      const reportPageCount = pdf.getPageCount();
      pdf.getPages().slice(0, reportPageCount).forEach((reportPage, index) => { text(reportPage, `Laporan lokal - ${profile.name} - ${periodLabel}`, margin, 17, 6.5, muted, false, 420); text(reportPage, `${index + 1} / ${reportPageCount}`, W - margin - 40, 17, 6.5, muted, true, 40); });

      if (includeReceipts) {
        const receipts = [...reportEntries].reverse().filter((entry) => entry.receipt);
        if (receipts.length) { const receiptCover = pdf.addPage([W, H]); header(receiptCover, 'LAMPIRAN BUKTI TRANSAKSI', subtitle); let receiptY = 738; text(receiptCover, 'Bukti yang disertakan dalam laporan ini:', margin, receiptY, 10, navy, true); receiptY -= 24; for (const entry of receipts) { text(receiptCover, `${entry.date}  |  ${entry.description}`, margin, receiptY, 8.5, navy, true, 360); text(receiptCover, entry.receipt?.name ?? '', 410, receiptY, 7.5, muted, false, 145); receiptY -= 23; if (receiptY < 55) break; } }
        let renderedReceipts = 0;
        for (const entry of [...reportEntries].reverse()) {
          if (!entry.receipt) continue;
          if (entry.receipt.type === 'application/pdf') {
            try { const bytes = Uint8Array.from(atob(entry.receipt.data.split(',')[1] ?? ''), (char) => char.charCodeAt(0)); const source = await PDFDocument.load(bytes); const copied = await pdf.copyPages(source, source.getPageIndices()); copied.forEach((receiptPage) => pdf.addPage(receiptPage)); } catch { /* Unsupported PDF receipt stays listed on the attachment index. */ }
          } else {
            try {
              const image = await pdf.embedJpg(await compressReceiptImage(entry.receipt.data));
              const receiptPage = pdf.addPage([W, H]); header(receiptPage, 'BON / BUKTI TRANSAKSI', `${entry.date}  |  ${entry.description}`);
              receiptPage.drawRectangle({ x: 36, y: 39, width: W - 72, height: 690, borderColor: line, borderWidth: 0.8, color: white });
              const scale = Math.min((W - 92) / image.width, 665 / image.height); const imageW = image.width * scale; const imageH = image.height * scale;
              receiptPage.drawImage(image, { x: (W - imageW) / 2, y: 51 + (665 - imageH) / 2, width: imageW, height: imageH });
            } catch { /* Unsupported image files remain listed in the transaction register. */ }
          }
          renderedReceipts += 1;
          if (renderedReceipts % 3 === 0) { setBusyAction(`Mengoptimalkan lampiran ${renderedReceipts} dari ${receipts.length}…`); await new Promise<void>((resolve) => window.setTimeout(resolve, 0)); }
        }
      }
      setBusyAction('Menyimpan file PDF…');
      const pdfBytes = await pdf.save();
      const pdfBuffer = pdfBytes.buffer.slice(pdfBytes.byteOffset, pdfBytes.byteOffset + pdfBytes.byteLength) as ArrayBuffer;
      saveBlob(new Blob([pdfBuffer], { type: 'application/pdf' }), `laporan-${book}-${reportAccount === 'all' ? 'semua-rekening' : reportAccountLabel.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${periodMode === 'custom' ? `${periodBounds.start}-${periodBounds.end}` : periodMode === 'all' ? 'semua-tanggal' : month}.pdf`); setNotice('PDF berhasil dibuat. Jika unduhan tidak langsung muncul, periksa daftar unduhan browser.');
    } catch (error) { console.error('Gagal membuat PDF keuangan:', error); setNotice(error instanceof Error ? `PDF gagal dibuat: ${error.message}` : 'PDF gagal dibuat. Coba lagi tanpa menyertakan bon.'); }
    finally { setBusy(false); setBusyAction(''); }
  };

  const makeReportInWorker = async () => {
    if (!store || !profile) return;
    setBusy(true); setBusyAction('Menyiapkan data laporan…');
    // Let React paint the busy state before walking a potentially large local ledger.
    await new Promise<void>((resolve) => window.setTimeout(resolve, 0));
    const metrics = [
      { label: book === 'personal' ? 'PEMASUKAN' : 'PENDAPATAN', value: reportIncome },
      { label: book === 'personal' ? 'PENGELUARAN' : 'BEBAN', value: reportExpenses },
      { label: 'HASIL PERIODE', value: reportProfit },
      { label: reportAccount === 'all' ? 'SALDO KAS & BANK' : `SALDO ${reportAccountLabel.toLocaleUpperCase('id')}`, value: reportAccountBalance },
      { label: 'TOTAL INVESTASI', value: investmentValue },
      { label: book === 'personal' ? 'KEKAYAAN BERSIH' : 'ASET BERSIH', value: netWorth },
    ];
    const entries: Array<{ date: string; description: string; category: string; account: string; amount: number; kind: string }> = [];
    const receipts: Array<{ date: string; description: string; name: string; type: string; data: string }> = [];
    // Yield in small batches so a large history never makes the page look frozen.
    for (let end = reportEntries.length; end > 0; end -= 250) {
      const start = Math.max(0, end - 250);
      setBusyAction(`Menyiapkan transaksi ${reportEntries.length - end + Math.min(250, end)} dari ${reportEntries.length}…`);
      for (let index = end - 1; index >= start; index -= 1) {
        const entry = reportEntries[index];
        const sourceName = ledgerAccounts.find((item) => item.id === entry.accountId)?.name ?? entry.account;
        const destinationName = ledgerAccounts.find((item) => item.id === entry.destinationAccountId)?.name;
        entries.push({ date: entry.date, description: entry.description, category: entry.category, account: destinationName && (entry.kind === 'transfer' || entry.kind === 'borrow' || entry.kind === 'debt_payment') ? `${sourceName} → ${destinationName}` : sourceName, amount: entry.amount, kind: entry.kind });
        if (includeReceipts && entry.receipt) receipts.push({ date: entry.date, description: entry.description, name: entry.receipt.name, type: entry.receipt.type, data: entry.receipt.data });
      }
      await new Promise<void>((resolve) => window.setTimeout(resolve, 0));
    }
    const reportData = {
      title: book === 'personal' ? 'LAPORAN KEUANGAN PRIBADI' : 'LAPORAN KEUANGAN PERUSAHAAN',
      subtitle: `${book === 'personal' ? profile.name : profile.businessName || profile.name} | ${periodLabel} | ${reportAccountLabel}${reportCoa !== 'all' ? ` | COA: ${reportCoa}` : ''} | Dibuat ${new Intl.DateTimeFormat('id-ID', { dateStyle: 'long' }).format(new Date())}`,
      profileName: book === 'personal' ? profile.name : profile.businessName || profile.name, periodLabel, metrics,
      trend: analysisTrend.map(({ label, income: trendIncome, expense }) => ({ label, income: trendIncome, expense })),
      categories: reportExpenseGroups.map(({ name, value }) => ({ name, value })),
      accounts: reportAccountBalances.map((item) => ({ name: item.name, balance: item.balance, liability: item.accountType === 'credit_card' || item.accountType === 'loan' })),
      holdings: holdings.map((item) => ({ label: item.label, quantity: item.quantity, unit: item.assetType === 'gold' ? 'gram' : item.assetType === 'stock' ? 'lembar' : 'unit', value: item.quantity * (store.quotes[item.key]?.price ?? item.cost / Math.max(item.quantity, 1e-9)) })),
      entries,
      receipts,
    };
    try {
      const pdfBytes = await new Promise<ArrayBuffer>((resolve, reject) => {
        const pdfWorker = new Worker(new URL('../../workers/finance-report.worker.ts', import.meta.url), { type: 'module' });
        pdfWorker.onmessage = (event: MessageEvent<{ bytes?: ArrayBuffer; error?: string; progress?: string }>) => {
          if (event.data.progress) { setBusyAction(event.data.progress); return; }
          pdfWorker.terminate();
          if (event.data.error) reject(new Error(event.data.error));
          else if (event.data.bytes) resolve(event.data.bytes);
          else reject(new Error('Worker tidak mengembalikan file PDF.'));
        };
        pdfWorker.onerror = (event) => { pdfWorker.terminate(); reject(new Error(event.message || 'Worker PDF gagal dijalankan.')); };
        pdfWorker.postMessage({ data: reportData });
      });
      saveBlob(new Blob([pdfBytes], { type: 'application/pdf' }), `laporan-${book}-${reportAccount === 'all' ? 'semua-rekening' : reportAccountLabel.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${periodMode === 'custom' ? `${periodBounds.start}-${periodBounds.end}` : periodMode === 'all' ? 'semua-tanggal' : month}.pdf`);
      setNotice('PDF berhasil dibuat dan diunduh.');
    } catch (error) {
      console.error('Gagal membuat PDF keuangan:', error);
      setNotice(error instanceof Error ? `PDF gagal dibuat: ${error.message}` : 'PDF gagal dibuat. Coba lagi tanpa menyertakan bon.');
    } finally { setBusy(false); setBusyAction(''); }
  };
  const backup = () => { if (!store) return; saveBlob(new Blob([JSON.stringify(store, null, 2)], { type: 'application/json' }), 'cadangan-keuangan.json'); };
  const aiFinanceContext = {
    buku: book === 'personal' ? 'Pribadi' : 'Perusahaan', profil: book === 'business' ? profile?.businessName || profile?.name : profile?.name,
    periode: periodLabel, pemasukanPendapatan: income, pengeluaranBeban: expenses, arusKasBersihAtauHasilPeriode: profit,
    totalKasRekening: allCash, totalNilaiInvestasiEstimasi: investmentValue, totalKewajibanTercatat: totalLiabilities, kekayaanBersihEstimasi: netWorth,
    pengeluaranPerKategori: expenseGroups.map((item) => ({ kategori: item.name, jumlah: item.value })),
    rekening: accountBalances.map(({ name, balance, accountType, dueDay, monthlyInstallment }) => ({ nama: name, saldo: balance, jenis: accountType ?? 'kas/bank', jatuhTempoTanggal: dueDay, targetCicilanBulanan: monthlyInstallment })),
    portofolio: holdings.map(({ label, assetType, quantity, cost, key }) => ({ aset: label, jenis: assetType, unit: quantity, nilaiPerolehan: cost, nilaiEstimasi: quantity * (store?.quotes[key]?.price ?? cost / Math.max(quantity, 1e-9)) })),
    catatan: 'Ringkasan agregat dari transaksi yang dicatat. Bukan data rekening atau laporan lengkap; bunga pinjaman mungkin tidak tersedia.',
  };
  const restore = async (file?: File) => {
    if (!file || !store || saving || saveError) return;
    try {
      const parsed = JSON.parse(await file.text()) as FinanceStore;
      validateSiteBackupSnapshot({version:1, data:{localStorage:{},finance:{id:'main',value:parsed}}});
      const migrated = ensureLedgerAccounts({ ...parsed, quotes: parsed.quotes ?? {} });
      if (!window.confirm('Ganti buku keuangan dengan cadangan ini? Salinan data saat ini akan disimpan di Backup lokal.')) return;
      await checkpoint('restore');
      setStore(migrated);
      setProfileId(migrated.profiles[0]?.id ?? '');
      setAccount('');
      setNotice('Cadangan dimuat. Periksa status penyimpanan.');
    } catch {
      setNotice('Pemulihan dibatalkan. Periksa file cadangan dan ruang penyimpanan browser.');
    }
  };

  if (loadError) return <p role="alert">Buku keuangan tidak dapat dibaca. Penulisan dihentikan untuk menjaga data. Coba muat ulang atau buka Backup lokal.</p>;
  if (!store) return <div className="mx-auto max-w-6xl rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-600">Membuka buku keuangan lokal…</div>;

  return <section className="mx-auto max-w-7xl space-y-5">
    <header className="overflow-hidden rounded-3xl bg-gradient-to-br from-slate-950 via-slate-900 to-blue-950 p-5 text-white shadow-lg sm:p-7"><div className="flex flex-wrap items-start justify-between gap-4"><div><p className="text-xs font-semibold uppercase tracking-[.2em] text-blue-200">{book === 'personal' ? 'Buku Keuangan Personal' : 'Buku Keuangan Perusahaan'}</p><h1 className="mt-2 text-2xl font-bold sm:text-3xl">{book === 'personal' ? 'Keuangan Pribadi' : `Keuangan Perusahaan${profile?.businessName ? ` · ${profile.businessName}` : ''}`}</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-slate-300">{book === 'personal' ? 'Kelola arus kas, rekening, investasi, utang, dan kebiasaan belanja pribadi.' : 'Kelola pemasukan, biaya operasional, kas, aset, kewajiban, dan laporan perusahaan.'} Data tetap tersimpan lokal; gunakan alat Backup lokal untuk mengunduh atau memulihkan data.</p></div><div className="flex flex-wrap gap-2"><button type="button" onClick={backup} className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-3 py-2 text-xs font-semibold text-white hover:bg-white/15"><Download size={15}/>Cadangan JSON</button><label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-3 py-2 text-xs font-semibold text-white hover:bg-white/15"><FileImage size={15}/>Pulihkan<input disabled={saving || !!saveError} type="file" accept="application/json,.json" className="sr-only" onChange={(event) => void restore(event.target.files?.[0])}/></label></div></div>
    </header>
    {notice && <p role="status" className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700">{notice}</p>}
    {saveError && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-800">{saveError}</p>}
    {saving && <p role="status" className="flex items-center gap-2 text-xs text-slate-500"><LoaderCircle size={14} className="animate-spin"/>Menyimpan perubahan di perangkat…</p>}

    <section className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end"><div className="grid gap-3 sm:grid-cols-[minmax(160px,1fr)_auto]"><label className="text-xs font-medium text-slate-600">Profil lokal<select value={profile?.id ?? ''} onChange={(event) => setProfileId(event.target.value)} className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900">{store.profiles.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label><div className="grid gap-2 sm:grid-cols-2"><label className="text-xs font-medium text-slate-600">Periode<select value={periodMode} onChange={(event) => setPeriodMode(event.target.value as typeof periodMode)} className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900"><option value="month">Bulanan</option><option value="quarter">Kuartalan</option><option value="year">Tahunan</option><option value="custom">Rentang tanggal</option><option value="all">Semua tanggal</option></select></label>{periodMode === "custom" ? <><label className="text-xs font-medium text-slate-600">Dari<input type="date" value={customStart} onChange={(event) => setCustomStart(event.target.value)} className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"/></label><label className="text-xs font-medium text-slate-600">Sampai<input type="date" value={customEnd} onChange={(event) => setCustomEnd(event.target.value)} className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"/></label></> : periodMode !== "all" ? <label className="text-xs font-medium text-slate-600">{periodMode === "year" ? "Tahun" : periodMode === "quarter" ? "Pilih tanggal dalam kuartal" : "Bulan"}<input type={periodMode === "year" ? "number" : "month"} value={periodMode === "year" ? month.slice(0,4) : month} onChange={(event) => setMonth(periodMode === "year" ? `${event.target.value}-01` : event.target.value || monthKey())} className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900"/></label> : null}</div></div><div className="flex gap-2"><input value={newProfileName} onChange={(event) => setNewProfileName(event.target.value)} placeholder={book === 'personal' ? 'Profil orang baru' : 'Profil perusahaan baru'} className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2.5 text-sm text-slate-900"/><button type="button" onClick={addProfile} className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-2.5 text-xs font-semibold text-white"><Plus size={14}/>Profil</button></div></section>

    <nav aria-label={`Menu ${book === 'personal' ? 'keuangan pribadi' : 'keuangan perusahaan'}`} className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">{([
      ['overview', book === 'personal' ? 'Ringkasan' : 'Dashboard'],
      ...(book === 'personal' ? [['planner', 'Financial Planner']] : []),
      ['transactions', book === 'personal' ? 'Transaksi' : 'Jurnal & transaksi'],
      ['csv-import', 'Impor CSV'],
      ['accounts', book === 'personal' ? 'Rekening' : 'Kas & akun'],
      ['portfolio', book === 'personal' ? 'Investasi' : 'Aset'],
      ['debts', book === 'personal' ? 'Utang & cicilan' : 'Utang & kewajiban'],
      ['analysis', 'Analisis'], ['reports', book === 'personal' ? 'Laporan PDF' : 'Jurnal & laporan'], ['ai', 'AI Keuangan'],
    ] as [FinanceSection, string][]).map(([id, label]) => <button key={id} type="button" onClick={() => setSection(id)} aria-current={section === id ? 'page' : undefined} className={`shrink-0 rounded-xl border px-4 py-2.5 text-xs font-semibold transition ${section === id ? 'border-blue-700 bg-blue-700 text-white shadow-sm' : 'border-slate-200 bg-white text-slate-600 hover:border-blue-300 hover:text-blue-700'}`}>{label}</button>)}</nav>

    {section === 'planner' && book === 'personal' && profile && <FinancePlanner
      key={profile.id} goals={profile.goals ?? []} onChange={goals => updateProfile({ goals })}
      today={dateKey(new Date())} entries={currentEntries}
      positions={portfolioPositions(currentEntries.filter(entry => entry.date <= dateKey(new Date())))}
      accounts={balances(ledgerAccounts, currentEntries.filter(entry => entry.date <= dateKey(new Date())))}
    />}
    {section === 'ai' && <FinancialAssistant key={`${book}-${profile?.id}`} book={book} context={aiFinanceContext}/>}

    {section === 'overview' && <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
      {[{ label: book === 'personal' ? 'Pemasukan periode ini' : 'Pendapatan periode ini', value: income, tone: 'emerald' }, { label: book === 'personal' ? 'Pengeluaran periode ini' : 'Beban periode ini', value: expenses, tone: 'rose' }, { label: book === 'personal' ? 'Arus kas bersih' : 'Laba / rugi periode', value: profit, tone: profit >= 0 ? 'blue' : 'amber' }, { label: book === 'personal' ? 'Total utang' : 'Total kewajiban', value: totalLiabilities, tone: 'rose' }, { label: book === 'personal' ? 'Kekayaan bersih' : 'Aset bersih', value: netWorth, tone: 'violet' }].map((card) => <div key={card.label} className={`rounded-2xl border p-4 ${card.tone === 'emerald' ? 'border-emerald-200 bg-emerald-50' : card.tone === 'rose' ? 'border-rose-200 bg-rose-50' : card.tone === 'amber' ? 'border-amber-200 bg-amber-50' : card.tone === 'violet' ? 'border-violet-200 bg-violet-50' : 'border-blue-200 bg-blue-50'}`}><p className="text-xs font-medium text-slate-600">{card.label}</p><p className="mt-1 text-xl font-bold text-slate-900">{money(card.value)}</p><p className="mt-1 text-[10px] text-slate-500">{card.label.includes('utang') || card.label.includes('kewajiban') ? `${accountBalances.filter((item) => item.accountType === 'loan' || item.accountType === 'credit_card').length} akun utang/kartu` : `Periode ${periodLabel}`}</p></div>)}
    </div>}

    {section === 'overview' && <section className="grid gap-4 lg:grid-cols-2"><article className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"><div className="flex items-center justify-between gap-3"><div><h2 className="font-semibold text-slate-900">Saldo rekening</h2><p className="mt-1 text-xs text-slate-500">Saldo berjalan dari saldo awal dan seluruh mutasi tercatat.</p></div><button type="button" onClick={() => setSection('accounts')} className="text-xs font-semibold text-blue-700">Kelola rekening →</button></div><div className="mt-3 space-y-2">{accountBalances.filter((item) => !item.accountType || item.accountType === 'cash').length ? accountBalances.filter((item) => !item.accountType || item.accountType === 'cash').map((item) => <div key={item.id} className="flex items-center justify-between gap-3 rounded-lg bg-slate-50 px-3 py-2.5"><div className="min-w-0"><span className="block truncate text-xs font-semibold text-slate-800">{item.name}</span><span className="block truncate text-[10px] text-slate-500">Saldo awal {money(item.openingBalance)} {item.movement >= 0 ? '· mutasi +' : '· mutasi '}{money(item.movement)}</span></div><strong className="shrink-0 text-sm text-slate-900">{money(item.balance)}</strong></div>) : <p className="text-xs text-slate-500">Belum ada rekening kas.</p>}</div><p className="mt-3 border-t border-slate-100 pt-3 text-xs text-slate-600">Total saldo rekening <strong className="float-right text-slate-900">{money(allCash)}</strong></p></article><article className="rounded-2xl border border-rose-100 bg-white p-4 shadow-sm sm:p-5"><div className="flex items-center justify-between gap-3"><div><h2 className="font-semibold text-slate-900">Utang dan jadwal cicilan</h2><p className="mt-1 text-xs text-slate-500">Pantau kartu kredit, pinjaman, dan target bayar.</p></div><button type="button" onClick={() => setSection('debts')} className="text-xs font-semibold text-blue-700">Buka utang →</button></div><div className="mt-3 space-y-2">{accountBalances.filter((item) => item.accountType === 'credit_card' || item.accountType === 'loan').length ? accountBalances.filter((item) => item.accountType === 'credit_card' || item.accountType === 'loan').map((item) => <div key={item.id} className="flex items-center justify-between gap-3 rounded-lg bg-rose-50 px-3 py-2.5"><div className="min-w-0"><p className="truncate text-xs font-medium text-slate-800">{item.name}</p><p className="text-[10px] text-slate-500">{item.dueDay ? `Jatuh tempo tgl ${item.dueDay}` : 'Jatuh tempo belum diatur'}{item.monthlyInstallment ? ` · target ${money(item.monthlyInstallment)}/bln` : ''}</p></div><strong className="shrink-0 text-sm text-rose-700">{money(item.balance)}</strong></div>) : <p className="text-xs text-slate-500">Belum ada saldo utang di profil ini.</p>}</div><p className="mt-3 border-t border-rose-100 pt-3 text-xs text-slate-600">Total kewajiban <strong className="float-right text-rose-700">{money(totalLiabilities)}</strong></p></article></section>}

    {section === 'analysis' && <section className="grid gap-4 lg:grid-cols-2" aria-label={`Analisis ${book === 'personal' ? 'keuangan pribadi' : 'perusahaan'}`}>
      <article className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"><div className="flex items-start justify-between gap-3"><div><h2 className="font-semibold text-slate-900">{book === 'personal' ? 'Pengeluaran paling banyak ke mana?' : 'Beban perusahaan terbesar'}</h2><p className="mt-1 text-xs text-slate-500">Rincian kategori · {periodLabel}</p></div><span className="rounded-full bg-rose-50 px-2.5 py-1 text-[10px] font-semibold text-rose-700">{money(expenses)}</span></div>
        {expenseGroups.length ? <div className="mt-4 space-y-3">{expenseGroups.slice(0, 6).map((item, index) => { const share = expenses ? item.value / expenses * 100 : 0; return <div key={item.name}><div className="mb-1 flex items-center justify-between gap-2 text-xs"><span className="truncate font-medium text-slate-800">{index + 1}. {item.name}</span><span className="shrink-0 text-slate-600">{money(item.value)} · {share.toFixed(0)}%</span></div><div className="h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-rose-500" style={{ width: `${share}%` }}/></div></div>; })}</div> : <p className="mt-4 rounded-xl bg-slate-50 p-4 text-xs text-slate-500">Belum ada pengeluaran pada periode ini.</p>}
        {expenseGroups[0] && <p className="mt-4 rounded-lg bg-rose-50 p-3 text-xs leading-5 text-rose-900">{book === 'personal' ? 'Pengeluaran terbesar' : 'Beban terbesar'} ada di <strong>{expenseGroups[0].name}</strong>, sebesar {money(expenseGroups[0].value)} ({(expenseGroups[0].value / Math.max(expenses, 1) * 100).toFixed(0)}% dari total).</p>}
      </article>
      <article className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"><div><h2 className="font-semibold text-slate-900">Tren periode terpilih</h2><p className="mt-1 text-xs text-slate-500">{periodLabel} · {analysisIsDaily ? 'per hari' : 'per bulan'}</p></div>
        {analysisTrend.some((item) => item.income || item.expense) ? <><div className="mt-4 flex items-center gap-4 text-[10px] text-slate-600"><span className="inline-flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-sm bg-blue-500"/>{book === 'personal' ? 'Pemasukan' : 'Pendapatan'}</span><span className="inline-flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-sm bg-rose-500"/>{book === 'personal' ? 'Pengeluaran' : 'Beban'}</span></div><svg viewBox="0 0 600 210" role="img" aria-label={`Grafik pemasukan dan pengeluaran: ${periodLabel}`} className="mt-2 h-auto w-full overflow-visible"><line x1="25" y1="165" x2="585" y2="165" stroke="#cbd5e1" strokeWidth="1"/>{analysisTrend.map((item, index) => { const count = analysisTrend.length; const groupWidth = 560 / count; const x = 30 + index * groupWidth + groupWidth * 0.12; const barWidth = Math.max(2, Math.min(16, groupWidth * 0.31)); const incomeHeight = item.income / trendMax * 125; const expenseHeight = item.expense / trendMax * 125; const showLabel = count <= 12 || index % Math.ceil(count / 12) === 0 || index === count - 1; return <g key={item.key}><rect x={x} y={165 - incomeHeight} width={barWidth} height={Math.max(item.income ? 2 : 0, incomeHeight)} rx="3" fill="#3b82f6"><title>{item.label}: pemasukan {money(item.income)}</title></rect><rect x={x + barWidth + 2} y={165 - expenseHeight} width={barWidth} height={Math.max(item.expense ? 2 : 0, expenseHeight)} rx="3" fill="#f43f5e"><title>{item.label}: pengeluaran {money(item.expense)}</title></rect>{showLabel && <text x={x + barWidth} y="188" textAnchor="middle" fill="#64748b" fontSize="9">{item.label}</text>}</g>; })}</svg></> : <p className="mt-4 rounded-xl bg-slate-50 p-4 text-xs text-slate-500">Belum ada transaksi pada rentang ini.</p>}
      </article>
      <div className="lg:col-span-2"><FinanceForecast entries={currentEntries} today={dateKey(new Date())} periodEnd={periodBounds.end} categories={expenseGroups} book={book}/></div>
      <article className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"><div><h2 className="font-semibold text-slate-900">Komposisi aset</h2><p className="mt-1 text-xs text-slate-500">Berdasarkan saldo dan nilai investasi saat ini</p></div>{(() => { const cash = Math.max(0, allCash); const invested = Math.max(0, investmentValue); const total = cash + invested; const cashShare = total ? cash / total * 100 : 0; return total ? <div className="mt-4"><div className="flex h-4 overflow-hidden rounded-full bg-slate-100" role="img" aria-label={`Kas ${cashShare.toFixed(0)} persen, investasi ${(100 - cashShare).toFixed(0)} persen`}><div className="bg-emerald-500" style={{ width: `${cashShare}%` }}/><div className="bg-violet-500" style={{ width: `${100 - cashShare}%` }}/></div><div className="mt-4 grid gap-3 sm:grid-cols-2"><div className="rounded-xl bg-emerald-50 p-3"><p className="text-[10px] font-medium text-emerald-800">Kas · {cashShare.toFixed(0)}%</p><p className="mt-1 text-sm font-bold text-slate-900">{money(cash)}</p></div><div className="rounded-xl bg-violet-50 p-3"><p className="text-[10px] font-medium text-violet-800">Investasi · {(100 - cashShare).toFixed(0)}%</p><p className="mt-1 text-sm font-bold text-slate-900">{money(invested)}</p></div></div><p className="mt-3 text-[10px] text-slate-500">Total aset tercatat: {money(total)}</p></div> : <p className="mt-4 rounded-xl bg-slate-50 p-4 text-xs text-slate-500">Catat saldo kas atau pembelian aset untuk melihat komposisinya.</p>; })()}</article>
      <article className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"><div><h2 className="font-semibold text-slate-900">Saldo tiap rekening</h2><p className="mt-1 text-xs text-slate-500">Saldo berjalan, diurutkan dari yang terbesar</p></div>{(() => { const rows = accountBalances.filter((item) => !item.accountType || item.accountType === 'cash').sort((a, b) => b.balance - a.balance); const max = Math.max(1, ...rows.map((item) => Math.abs(item.balance))); return rows.length ? <svg viewBox={`0 0 600 ${Math.max(90, rows.length * 42 + 20)}`} role="img" aria-label="Grafik saldo per rekening" className="mt-3 h-auto max-h-72 w-full"><line x1="170" y1="8" x2="170" y2={rows.length * 42 + 5} stroke="#cbd5e1"/>{rows.map((item, index) => { const y = index * 42 + 19; const width = Math.abs(item.balance) / max * 290; return <g key={item.id}><text x="158" y={y + 4} textAnchor="end" fill="#475569" fontSize="11">{item.name.length > 20 ? `${item.name.slice(0, 18)}…` : item.name}</text><rect x="176" y={y - 9} width={Math.max(item.balance ? 2 : 0, width)} height="18" rx="5" fill={item.balance < 0 ? '#f43f5e' : '#10b981'}><title>{item.name}: {money(item.balance)}</title></rect><text x="480" y={y + 4} fill="#0f172a" fontSize="11" fontWeight="600">{money(item.balance)}</text></g>; })}</svg> : <p className="mt-4 text-xs text-slate-500">Belum ada rekening untuk dibandingkan.</p>; })()}</article>
      <article className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"><div><h2 className="font-semibold text-slate-900">{book === 'personal' ? 'Transaksi terbesar periode ini' : 'Beban terbesar periode ini'}</h2><p className="mt-1 text-xs text-slate-500">Pengeluaran tunggal tertinggi · {periodLabel}</p></div>{largestExpense ? <div className="mt-4 rounded-xl border border-rose-100 bg-rose-50 p-4"><p className="text-xs text-rose-800">{largestExpense.date} · {largestExpense.category}</p><p className="mt-1 truncate font-semibold text-slate-900">{largestExpense.description}</p><p className="mt-2 text-xl font-bold text-rose-700">{money(largestExpense.amount)}</p></div> : <p className="mt-4 rounded-xl bg-slate-50 p-4 text-xs text-slate-500">Belum ada pengeluaran untuk dibandingkan.</p>}</article>
    </section>}

    {section !== 'planner' && section !== 'overview' && section !== 'analysis' && <section className={`grid gap-4 ${section === 'transactions' || section === 'debts' ? 'xl:grid-cols-[minmax(0,1fr)_minmax(320px,.9fr)]' : 'grid-cols-1'}`}>
      {(section === 'accounts' || section === 'transactions' || section === 'debts') && <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        {section === 'debts' && <section className="rounded-xl border border-rose-100 bg-rose-50 p-4"><h2 className="font-semibold text-slate-900">Saldo dan jadwal kewajiban</h2><p className="mt-1 text-xs text-slate-600">Saldo berjalan, jatuh tempo, dan target bulanan profil ini.</p><div className="mt-3 space-y-2">{accountBalances.filter((item) => item.accountType === 'credit_card' || item.accountType === 'loan').length ? accountBalances.filter((item) => item.accountType === 'credit_card' || item.accountType === 'loan').map((item) => <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white p-3"><div><p className="text-sm font-semibold text-slate-900">{item.name}</p><p className="text-[10px] text-slate-500">{item.accountType === 'credit_card' ? 'Kartu kredit' : 'Pinjaman'}{item.dueDay ? ` · jatuh tempo setiap tanggal ${item.dueDay}` : ''}{item.monthlyInstallment ? ` · target cicilan ${money(item.monthlyInstallment)}/bulan` : ''}</p></div><strong className="text-sm text-rose-700">{money(item.balance)} terutang</strong></div>) : <p className="rounded-lg bg-white p-3 text-xs text-slate-500">Belum ada utang atau kartu kredit. Tambahkan akun dari menu Kas & akun.</p>}</div><p className="mt-3 text-[10px] leading-4 text-rose-800">Jadwal ditampilkan sebagai pengingat. Masukkan nominal pokok dan bunga sesuai tagihan sebenarnya.</p></section>}
        {section === 'accounts' && <div className="rounded-xl border border-slate-200 bg-slate-50 p-3"><h3 className="text-xs font-semibold text-slate-800">Rekening, kartu kredit & utang</h3><p className="mt-1 text-[10px] leading-4 text-slate-500">Masukkan saldo awal rekening atau jumlah utang yang masih berjalan. Atur tanggal jatuh tempo dan target cicilan bulanan bila diperlukan.</p><div className="mt-3 grid gap-2 sm:grid-cols-2"><input value={newAccountName} onChange={(event) => setNewAccountName(event.target.value)} placeholder="Contoh: BCA · rekening gaji" className="min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"/><select value={newAccountType} onChange={(event) => setNewAccountType(event.target.value as 'cash' | 'credit_card' | 'loan')} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"><option value="cash">Rekening kas / bank</option><option value="credit_card">Kartu kredit</option><option value="loan">Utang / cicilan</option></select><label className="text-[10px] text-slate-600">{newAccountType === 'cash' ? 'Saldo awal rekening' : 'Jumlah utang saat ini'}<NumericInput min={0} value={openingBalance} onValueChange={setOpeningBalance} className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"/></label><button type="button" onClick={addAccount} className="self-end rounded-lg bg-slate-800 px-3 py-2 text-xs font-semibold text-white">Tambah akun</button>{newAccountType !== 'cash' && <><label className="text-[10px] text-slate-600">Tanggal jatuh tempo (1–31)<input type="number" min="1" max="31" value={dueDay || ''} onChange={(event) => setDueDay(Math.floor(Math.min(31, Math.max(0, Number(event.target.value)))))} placeholder="Opsional" className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"/></label><label className="text-[10px] text-slate-600">Target cicilan per bulan (Rp, bukan jumlah bulan)<NumericInput min={0} value={monthlyInstallment} onValueChange={setMonthlyInstallment} className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"/></label></>}</div><div className="mt-3 grid gap-2 sm:grid-cols-2">{accountBalances.map((item) => { const isDefault = ['Kas', 'Bank', 'E-wallet'].includes(item.name); const inUse = store.entries.some((entry) => entry.accountId === item.id || entry.destinationAccountId === item.id); return <div key={item.id} className="flex items-center justify-between gap-2 rounded-lg bg-white px-3 py-2 text-xs"><span className="min-w-0"><span className="block truncate text-slate-700">{item.name}</span><span className="block text-[9px] text-slate-500">{item.accountType === 'credit_card' ? 'Kartu kredit · utang' : item.accountType === 'loan' ? 'Pinjaman · utang' : 'Kas / bank'}{item.dueDay ? ` · jatuh tempo tgl ${item.dueDay}` : ''}{item.monthlyInstallment ? ` · target ${money(item.monthlyInstallment)}/bln` : ''}</span></span><strong className={`shrink-0 ${item.accountType === 'credit_card' || item.accountType === 'loan' ? 'text-rose-700' : 'text-slate-900'}`}>{money(item.balance)}{item.accountType === 'credit_card' || item.accountType === 'loan' ? ' terutang' : ''}</strong><button type="button" onClick={() => removeAccount(item.id)} disabled={isDefault || inUse} title={isDefault ? 'Akun bawaan tidak bisa dihapus' : inUse ? 'Masih dipakai transaksi' : 'Hapus rekening'} aria-label={`Hapus rekening ${item.name}`} className="rounded-md p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 disabled:cursor-not-allowed disabled:opacity-30"><Trash2 size={14}/></button></div>; })}</div></div>}
        {section === 'accounts' && book === 'business' && <label className="block text-xs font-medium text-slate-600">Nama perusahaan<input value={profile?.businessName ?? ''} onChange={(event) => updateProfile({ businessName: event.target.value })} placeholder="Contoh: PT Toko Fatih" className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"/></label>}
        {(section === 'transactions' || section === 'debts') && <div className="border-t border-slate-100 pt-4"><div className="mb-3"><h2 className="font-semibold text-slate-900">{section === 'debts' ? 'Catat pinjaman, belanja kartu, atau cicilan' : book === 'personal' ? 'Tambah transaksi pribadi' : 'Tambah transaksi perusahaan'}</h2><p className="mt-1 text-xs text-slate-500">Transaksi tersimpan terpisah untuk {book === 'personal' ? 'profil ini' : 'perusahaan ini'}.</p></div>
          <div className="grid gap-3 sm:grid-cols-2"><label className="text-xs font-medium text-slate-600">Jenis<select value={kind} onChange={(event) => setKind(event.target.value as EntryKind)} className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm">{visibleEntryKinds.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label><label className="text-xs font-medium text-slate-600">Tanggal<input type="date" value={date} onChange={(event) => setDate(event.target.value)} className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm"/></label><label className="text-xs font-medium text-slate-600 sm:col-span-2">Keterangan<input value={description} onChange={(event) => setDescription(event.target.value)} placeholder={kind === 'buy' || kind === 'sell' ? 'Contoh: Beli reksa dana indeks' : kind === 'transfer' ? 'Contoh: Pindah dana ke rekening tabungan' : kind === 'borrow' ? 'Contoh: Pinjaman pendidikan' : kind === 'debt_payment' ? 'Contoh: Cicilan bulan ini' : 'Contoh: Belanja bulanan'} className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"/></label><label className="text-xs font-medium text-slate-600">Kategori<select value={category} onChange={(event) => { setCategory(event.target.value); setCustomPrincipal(null); }} className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm">{categories[kind].map((item) => <option key={item}>{item}</option>)}</select></label>
          {kind === 'buy' || kind === 'sell' ? <><label className="text-xs font-medium text-slate-600">Jenis aset<select value={assetType} onChange={(event) => setAssetType(event.target.value as AssetType)} className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm"><option value="stock">Saham Indonesia</option><option value="mutual_fund">Reksa dana</option><option value="gold">Emas · gram</option></select></label>{assetType !== 'gold' && <label className="text-xs font-medium text-slate-600">{assetType === 'stock' ? 'Kode saham BEI' : 'Nama / kode reksa dana'}<input value={symbol} onChange={(event) => setSymbol(event.target.value.toUpperCase())} placeholder={assetType === 'stock' ? 'BBCA' : 'Contoh: indeks saham'} className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"/></label>}<label className="text-xs font-medium text-slate-600">Jumlah {assetType === 'gold' ? '(gram)' : assetType === 'stock' ? '(lembar saham)' : '(unit)' }<NumericInput min={0} value={quantity} onValueChange={setQuantity} className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"/></label><label className="text-xs font-medium text-slate-600">Harga per {assetType === 'gold' ? 'gram' : assetType === 'stock' ? 'saham' : 'unit / NAB'} (IDR)<NumericInput min={0} value={unitPrice} onValueChange={setUnitPrice} className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"/></label><div className="rounded-lg bg-slate-50 p-3 text-xs text-slate-600">Nilai transaksi otomatis: <strong className="text-slate-900">{money(amount)}</strong>{assetType === 'stock' && <span className="block pt-1">Jumlah saham diisi dalam lembar, bukan lot.</span>}{assetType === 'mutual_fund' && <span className="block pt-1">Harga unit/NAB dapat diisi atau diperbarui manual.</span>}</div></> : kind === 'debt_payment' ? null : <label className="text-xs font-medium text-slate-600">{kind === 'transfer' ? 'Nominal transfer (IDR)' : kind === 'borrow' ? 'Jumlah pinjaman diterima (IDR)' : 'Nominal (IDR)'}<NumericInput min={0} value={amount} onValueChange={setAmount} className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"/></label>}
          {kind !== 'debt_payment' && <label className="text-xs font-medium text-slate-600">{kind === 'transfer' ? 'Rekening sumber' : kind === 'borrow' ? 'Rekening penerima dana' : 'Rekening kas / bank / kartu'}<select value={activeAccount?.id ?? ''} onChange={(event) => setAccount(event.target.value)} className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm">{selectableSourceAccounts.map((item) => <option key={item.id} value={item.id}>{item.name}{item.accountType === 'credit_card' ? ' · kartu kredit' : ''}</option>)}</select></label>}
          {kind === 'debt_payment' && <><label className="text-xs font-medium text-slate-600">Total pembayaran (pokok + bunga/biaya)<NumericInput min={0} value={amount} onValueChange={setAmount} className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"/></label><label className="text-xs font-medium text-slate-600">Bagian pokok yang mengurangi utang<NumericInput min={0} disabled={interestOnly} value={principalAmount} onValueChange={setCustomPrincipal} className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"/><span className="mt-1 block text-[10px] text-slate-500"> {interestOnly ? 'Hanya bunga / biaya. Saldo utang tidak berkurang.' : principalAmount > amount || principalAmount <= 0 && amount > 0 ? 'Pokok harus lebih dari nol dan tidak melebihi total.' : `Utang berkurang ${money(principalAmount)} · Bunga / biaya ${money(amount - principalAmount)}. Sesuaikan pokok jika ada bunga.`}</span></label><label className="text-xs font-medium text-slate-600">Rekening pembayaran<select value={activeAccount?.id ?? ''} onChange={(event) => setAccount(event.target.value)} className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm">{selectableSourceAccounts.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label></>}
          {(kind === 'transfer' || kind === 'borrow' || kind === 'debt_payment') && <label className="text-xs font-medium text-slate-600">{kind === 'transfer' ? 'Rekening tujuan' : kind === 'borrow' ? 'Catat sebagai utang / kartu kredit' : 'Utang / kartu kredit yang dibayar'}<select value={activeDestinationAccount?.id ?? ''} onChange={(event) => setDestinationAccount(event.target.value)} className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm">{selectableDestinationAccounts.map((item) => <option key={item.id} value={item.id}>{item.name}{item.accountType === 'credit_card' ? ' · kartu kredit' : item.accountType === 'loan' ? ' · utang' : ''}</option>)}</select></label>}
          <label className="text-xs font-medium text-slate-600 sm:col-span-2">Bon / bukti transaksi<input type="file" accept="image/jpeg,image/png,application/pdf" onChange={(event) => void uploadReceipt(event.target.files?.[0])} className="mt-1 block w-full rounded-lg border border-slate-200 bg-white p-2 text-xs file:mr-3 file:rounded-lg file:border-0 file:bg-blue-50 file:px-3 file:py-2 file:font-semibold file:text-blue-700"/>{receipt && <span className="mt-1 block text-emerald-700">Terlampir: {receipt.name}</span>}</label></div><button type="button" disabled={saving || busy} onClick={addEntry} className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white shadow-sm transition-all duration-200 hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50">{saving ? <LoaderCircle size={17} className="animate-spin" /> : <Plus size={17} />}{saving ? 'Menyimpan…' : 'Simpan transaksi'}</button>
        </div>}
      </div>}

      {(section === 'transactions' || section === 'csv-import' || section === 'debts' || section === 'portfolio' || section === 'reports') && <div className="space-y-4">
        {section === 'portfolio' && <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-semibold text-slate-900">{book === 'personal' ? 'Portofolio investasi' : 'Aset investasi perusahaan'}</h2><p className="mt-1 text-xs text-slate-500">Saham BEI, reksa dana, dan emas; harga juga bisa diisi manual.</p></div><button type="button" disabled={busy || !holdings.some((item) => item.assetType !== 'mutual_fund')} onClick={() => void refreshPrices()} className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 transition-all duration-200 disabled:opacity-50">{busy ? <LoaderCircle size={14} className="animate-spin"/> : <RefreshCw size={14} />}{busy ? busyAction || 'Memuat harga…' : 'Perbarui harga'}</button></div>
          {!holdings.length ? <p className="mt-4 rounded-xl bg-slate-50 p-4 text-xs text-slate-500">Catat pembelian saham, reksa dana, atau emas untuk melihat portofolio di sini.</p> : <div className="mt-4 space-y-3">{holdings.map((holding) => { const quote = store.quotes[holding.key]; const fallback = holding.cost / holding.quantity; const unit = holding.assetType === 'gold' ? 'gram' : holding.assetType === 'stock' ? 'lembar saham' : 'unit'; const priceUnit = holding.assetType === 'gold' ? 'gram' : holding.assetType === 'stock' ? 'saham' : 'unit / NAB'; return <div key={holding.key} className="rounded-xl border border-slate-200 p-3"><div className="flex items-start justify-between gap-3"><div><p className="text-sm font-semibold text-slate-900">{holding.label}</p><p className="text-[11px] text-slate-500">{holding.quantity.toLocaleString('id-ID', { maximumFractionDigits: 4 })} {unit}</p></div><p className="text-right text-sm font-bold text-slate-900">{money(holding.quantity * (quote?.price ?? fallback))}</p></div><div className="mt-2 flex items-center gap-2"><span className="text-[10px] text-slate-500">Harga/{priceUnit}:</span><NumericInput min={0} value={quote?.price ?? fallback} onValueChange={(price) => setStore({ ...store, quotes: { ...store.quotes, [holding.key]: { price, currency: 'IDR', asOf: new Date().toISOString(), source: 'Input manual' } } })} className="min-w-0 flex-1 rounded-md border border-slate-300 px-2 py-1 text-xs"/>{quote && <span className="max-w-24 truncate text-[9px] text-slate-400" title={`${quote.source} · ${quote.asOf}`}>{quote.source}</span>}</div></div>; })}</div>}
          <p className="mt-3 text-[10px] leading-4 text-slate-400">Harga internet bersifat referensi, dapat terlambat, dan berbeda dari harga jual/beli aktual. Harga emas spot bukan harga toko; saham menggunakan kode BEI seperti BBCA.</p>
        </section>}
        {section === 'reports' && <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-semibold text-slate-900">{book === 'personal' ? 'Laporan keuangan pribadi' : 'Laporan perusahaan & jurnal umum'}</h2><p className="mt-1 text-xs text-slate-500">Ringkasan periode, daftar transaksi, saldo akun, dan lampiran opsional.</p></div><button type="button" disabled={busy} onClick={() => void makeReportInWorker()} className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white transition-all duration-200 hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-50">{busy ? <LoaderCircle size={14} className="animate-spin"/> : <Download size={14} />}{busy ? busyAction || 'Menyusun PDF…' : 'Buat PDF'}</button></div><div className="mt-3 grid gap-3 sm:grid-cols-2"><label className="block text-xs font-medium text-slate-600">Pilih rekening<select value={reportAccount} onChange={(event) => { setReportAccount(event.target.value); setReportCoa('all'); }} className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"><option value="all">Semua rekening</option>{ledgerAccounts.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label><label className="block text-xs font-medium text-slate-600">Pilih COA / kategori<select value={reportCoa} onChange={(event) => setReportCoa(event.target.value)} className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"><option value="all">Semua COA</option>{reportCategories.map((item) => <option key={item} value={item}>{item}</option>)}</select></label></div><p className="mt-1 text-[10px] text-slate-500">Rekening dan kategori membatasi transaksi serta bon dalam PDF. Saldo yang dicantumkan adalah saldo berjalan sekarang; kekayaan bersih tetap mencakup semua akun.</p><label className="mt-3 flex cursor-pointer items-center gap-2 text-xs text-slate-600"><input type="checkbox" checked={includeReceipts} onChange={(event) => setIncludeReceipts(event.target.checked)}/> Sertakan bon yang diunggah (foto dikompres; proses di latar belakang)</label>
          {book === 'business' && <div className="mt-3 rounded-lg border border-blue-100 bg-blue-50 p-3 text-xs text-blue-900"><strong>Akuntansi usaha:</strong> Pemasukan, beban, pembelian aset, dan penjualan aset otomatis dicatat sebagai jurnal debit-kredit seimbang. Laporan resmi akrual, utang, persediaan, dan pajak perlu disesuaikan.</div>}
        </section>}
        {section === 'csv-import' && <section className="rounded-2xl border border-blue-100 bg-white p-4 shadow-sm sm:p-5"><div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="font-semibold text-slate-900">Impor transaksi dari CSV</h2><p className="mt-1 max-w-2xl text-xs leading-5 text-slate-600">Pindahkan catatan dari spreadsheet atau ekspor bank. File dibaca lokal di browser dan tidak diunggah. Impor mendukung pemasukan/pengeluaran sampai 500 baris dan hanya menyimpan setelah kamu memeriksa pratinjau.</p></div><button type="button" onClick={downloadFinanceCsvTemplate} className="inline-flex shrink-0 items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"><Download size={14}/>Unduh template CSV</button></div>
          <div className="mt-3 flex flex-wrap items-center gap-2"><input ref={csvInputRef} type="file" accept=".csv,text/csv" aria-label="Pilih file transaksi CSV" onChange={(event) => void previewCsvImport(event.target.files?.[0])} className="max-w-full rounded-lg border border-slate-200 bg-white p-2 text-xs file:mr-3 file:rounded-md file:border-0 file:bg-blue-50 file:px-3 file:py-2 file:font-semibold file:text-blue-700"/><span className="text-[10px] text-slate-500">Maksimal 5 MB. Kolom wajib: date/tanggal, type/jenis, description/keterangan, amount/nominal. Tanggal: YYYY-MM-DD atau DD/MM/YYYY.</span></div>
          {csvBusy && <p role="status" className="mt-3 text-xs text-blue-700">Membaca CSV secara lokal…</p>}
          {csvPreview && <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3"><div className="flex flex-wrap items-center justify-between gap-2"><div><h3 className="text-xs font-semibold text-slate-800">Pratinjau: {csvPreview.fileName}</h3><p className="mt-1 text-[10px] text-slate-600">{csvPreview.rows.length} baris valid · {csvPreview.errors.length} baris bermasalah{csvPreview.fatalError ? ` · ${csvPreview.fatalError}` : ''}</p></div><div className="flex gap-2"><button type="button" onClick={() => setCsvPreview(null)} className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700">Batal</button><button type="button" disabled={!csvPreview.rows.length || Boolean(csvPreview.fatalError) || saving} onClick={importCsvRows} className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"><FileUp size={14}/>Impor {csvPreview.rows.length} baris valid</button></div></div>
            {csvPreview.rows.length > 0 && <div className="mt-3 overflow-x-auto"><table className="w-full min-w-[540px] text-left text-[10px]"><thead className="text-slate-500"><tr><th className="px-2 py-1.5">Tanggal</th><th className="px-2 py-1.5">Jenis</th><th className="px-2 py-1.5">Keterangan</th><th className="px-2 py-1.5">Kategori</th><th className="px-2 py-1.5 text-right">Nominal</th><th className="px-2 py-1.5">Rekening</th></tr></thead><tbody>{csvPreview.rows.slice(0, 5).map((row) => <tr key={row.line} className="border-t border-slate-200 text-slate-700"><td className="px-2 py-1.5">{row.date}</td><td className="px-2 py-1.5">{row.kind === 'income' ? 'Pemasukan' : 'Pengeluaran'}</td><td className="max-w-40 truncate px-2 py-1.5">{row.description}</td><td className="px-2 py-1.5">{row.category}</td><td className="px-2 py-1.5 text-right">{money(row.amount)}</td><td className="px-2 py-1.5">{row.account}</td></tr>)}</tbody></table>{csvPreview.rows.length > 5 && <p className="mt-1 text-[10px] text-slate-500">Menampilkan 5 dari {csvPreview.rows.length} baris valid.</p>}</div>}
            {csvPreview.errors.length > 0 && <div role="alert" className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-[10px] leading-4 text-amber-900"><p className="font-semibold">Baris yang tidak akan diimpor:</p><ul className="mt-1 list-inside list-disc">{csvPreview.errors.slice(0, 5).map((error, index) => <li key={`${error.line}-${index}`}>Baris {error.line}: {error.message}</li>)}</ul>{csvPreview.errors.length > 5 && <p className="mt-1">Dan {csvPreview.errors.length - 5} baris lainnya.</p>}</div>}
          </div>}
        </section>}
        {(section === 'transactions' || section === 'debts') && <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"><div className="mt-1 flex items-center justify-between border-b border-slate-100 pb-3"><h3 className="text-sm font-semibold text-slate-800">{section === 'debts' ? 'Aktivitas utang & kartu' : book === 'personal' ? 'Riwayat transaksi' : 'Jurnal transaksi perusahaan'} · {monthEntries.length}</h3><span className="text-xs text-slate-500">Kas: {money(allCash)}</span></div>
          <div className="mt-2 max-h-[480px] space-y-2 overflow-y-auto">{monthEntries.length ? monthEntries.map((entry) => { const source = ledgerAccounts.find((item) => item.id === entry.accountId)?.name ?? entry.account; const destination = ledgerAccounts.find((item) => item.id === entry.destinationAccountId)?.name; return <article key={entry.id} className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-slate-100 p-3"><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><span className={`rounded-full px-2 py-0.5 text-[9px] font-bold ${entry.kind === 'income' || entry.kind === 'sell' ? 'bg-emerald-50 text-emerald-700' : entry.kind === 'buy' ? 'bg-violet-50 text-violet-700' : entry.kind === 'transfer' ? 'bg-blue-50 text-blue-700' : 'bg-rose-50 text-rose-700'}`}>{ENTRY_KINDS.find((item) => item.value === entry.kind)?.label}</span><span className="text-[10px] text-slate-400">{entry.date}</span></div><p className="mt-1 truncate text-sm font-medium text-slate-900">{entry.description}</p><p className="text-[10px] text-slate-500">{entry.kind === 'transfer' || entry.kind === 'borrow' || entry.kind === 'debt_payment' ? `${source} ${entry.kind === 'transfer' ? '→' : entry.kind === 'borrow' ? '← pinjaman dari' : '→ bayar'} ${destination ?? 'rekening tujuan'}` : `${entry.category} · ${source}`}{entry.receipt ? ` · 📎 ${entry.receipt.name}` : ''}</p></div><div className="flex shrink-0 items-center gap-2"><span className={`text-xs font-bold ${entry.kind === 'income' || entry.kind === 'sell' || entry.kind === 'borrow' ? 'text-emerald-700' : entry.kind === 'transfer' ? 'text-blue-700' : 'text-slate-800'}`}>{entry.kind === 'income' || entry.kind === 'sell' || entry.kind === 'borrow' ? '+' : entry.kind === 'transfer' ? '↔ ' : '−'}{money(entry.amount)}</span><button type="button" onClick={() => removeEntry(entry.id)} aria-label="Hapus transaksi" className="rounded-md p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"><Trash2 size={14}/></button></div>
            {entry.kind === 'debt_payment' && <PaymentBreakdown entry={entry}
              balance={accountBalances.find(item => item.id === entry.destinationAccountId)?.balance}
              onSave={value => correctPrincipal(entry, value)} />}
          </article>; }) : <p className="rounded-xl bg-slate-50 p-4 text-xs text-slate-500">Belum ada catatan untuk {periodLabel}.</p>}</div>
        </section>}
      </div>}
    </section>}
  </section>;
}
