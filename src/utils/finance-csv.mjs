import Papa from 'papaparse';

const normalizeHeader = (value) => String(value ?? '')
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .toLowerCase()
  .replace(/[^a-z0-9]/g, '');

const HEADER_ALIASES = {
  date: ['date', 'tanggal', 'transactiondate'],
  type: ['type', 'jenis', 'tipe'],
  description: ['description', 'deskripsi', 'keterangan', 'detail'],
  category: ['category', 'kategori'],
  amount: ['amount', 'nominal', 'jumlah'],
  account: ['account', 'rekening', 'akun'],
};

function dateValue(value) {
  const input = String(value ?? '').trim();
  let year; let month; let day;
  let match = input.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (match) [, year, month, day] = match;
  else {
    match = input.match(/^(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{4})$/);
    if (!match) return null;
    [, day, month, year] = match;
  }
  const y = Number(year); const m = Number(month); const d = Number(day);
  const date = new Date(Date.UTC(y, m - 1, d));
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) return null;
  return `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

function amountValue(value) {
  let input = String(value ?? '').trim().replace(/^(?:IDR|Rp\.?)/i, '').replace(/\s/g, '');
  if (!input) return null;
  input = input.replace(/[()]/g, '').replace(/^[+-]/, '').replace(/[^\d.,]/g, '');
  if (!/\d/.test(input)) return null;

  const lastSeparator = Math.max(input.lastIndexOf(','), input.lastIndexOf('.'));
  const fractionLength = lastSeparator < 0 ? 0 : input.length - lastSeparator - 1;
  const hasDecimal = fractionLength > 0 && fractionLength <= 2;
  const whole = hasDecimal ? input.slice(0, lastSeparator).replace(/\D/g, '') : input.replace(/\D/g, '');
  const fraction = hasDecimal ? input.slice(lastSeparator + 1).replace(/\D/g, '') : '';
  const amount = Number(`${whole || '0'}${hasDecimal ? `.${fraction || '0'}` : ''}`);
  if (!Number.isFinite(amount) || amount <= 0) return null;
  return amount;
}

function normalizedRecord(record) {
  const result = new Map();
  for (const [key, value] of Object.entries(record ?? {})) result.set(normalizeHeader(key), String(value ?? '').trim());
  return result;
}

function field(record, name) {
  for (const alias of HEADER_ALIASES[name]) {
    const value = record.get(alias);
    if (value !== undefined) return value;
  }
  return '';
}

export function parseFinanceCsv(text, accounts, defaultAccountId) {
  if (typeof text !== 'string' || !text.trim()) return { rows: [], errors: [], fatalError: 'File CSV kosong.' };
  const parsed = Papa.parse(text, {
    header: true,
    skipEmptyLines: 'greedy',
    dynamicTyping: false,
    delimitersToGuess: [',', ';', '\t', '|'],
  });
  const records = parsed.data ?? [];
  if (!parsed.meta.fields?.length) return { rows: [], errors: [], fatalError: 'Header kolom tidak ditemukan.' };
  if (records.length > 500) return { rows: [], errors: [], fatalError: 'Maksimal 500 baris transaksi per impor.' };

  const headerRecord = new Map(parsed.meta.fields.map((header) => [normalizeHeader(header), header]));
  const missing = ['date', 'type', 'description', 'amount'].filter((key) => !HEADER_ALIASES[key].some((alias) => headerRecord.has(alias)));
  if (missing.length) return { rows: [], errors: [], fatalError: `Kolom wajib belum lengkap: ${missing.join(', ')}.` };

  const errors = parsed.errors.map((error) => ({ line: (error.row ?? 0) + 2, message: 'Format CSV pada baris ini tidak dapat dibaca.' }));
  const cashAccounts = accounts.filter((account) => !account.accountType || account.accountType === 'cash');
  const accountByName = new Map(cashAccounts.map((account) => [account.name.trim().toLocaleLowerCase(), account]));
  const rows = [];

  records.forEach((raw, index) => {
    const line = index + 2;
    const record = normalizedRecord(raw);
    const date = dateValue(field(record, 'date'));
    const kindText = normalizeHeader(field(record, 'type'));
    const kind = ['income', 'pemasukan', 'pendapatan'].includes(kindText)
      ? 'income'
      : ['expense', 'pengeluaran', 'beban'].includes(kindText) ? 'expense' : null;
    const description = field(record, 'description');
    const amount = amountValue(field(record, 'amount'));
    const accountName = field(record, 'account');
    const account = accountName ? accountByName.get(accountName.toLocaleLowerCase()) : cashAccounts.find((item) => item.id === defaultAccountId) ?? cashAccounts[0];
    const rowErrors = [];
    if (!date) rowErrors.push('Tanggal tidak valid; gunakan YYYY-MM-DD atau DD/MM/YYYY.');
    if (!kind) rowErrors.push('Jenis harus pemasukan/income atau pengeluaran/expense.');
    if (!description) rowErrors.push('Keterangan wajib diisi.');
    if (amount === null) rowErrors.push('Nominal harus angka lebih dari nol.');
    if (!account) rowErrors.push(accountName ? `Rekening “${accountName}” tidak ditemukan sebagai akun kas/bank.` : 'Tidak ada rekening kas/bank untuk transaksi ini.');
    if (rowErrors.length) {
      errors.push({ line, message: rowErrors.join(' ') });
      return;
    }
    rows.push({
      line,
      date,
      kind,
      description,
      category: field(record, 'category') || 'Lainnya',
      amount,
      account: account.name,
      accountId: account.id,
    });
  });

  return { rows, errors, fatalError: undefined };
}

export function financeCsvEntryKey(entry) {
  return [entry.profileId, entry.book, entry.date, entry.kind, entry.description.trim().toLocaleLowerCase(), entry.category.trim().toLocaleLowerCase(), entry.amount, entry.accountId ?? entry.account]
    .join('\u001f');
}

export const FINANCE_CSV_TEMPLATE = '\uFEFFdate,type,description,category,amount,account\r\n2026-01-05,expense,Contoh belanja,Makan,25000,Kas\r\n2026-01-06,income,Contoh pemasukan,Gaji,1000000,Bank\r\n';
