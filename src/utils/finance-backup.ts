export type FinanceBackupProfile = { id: string; name: string; businessName: string };
export type FinanceBackupAccount = {
  id: string;
  profileId: string;
  book: 'personal' | 'business';
  name: string;
  openingBalance: number;
  accountType?: 'cash' | 'credit_card' | 'loan';
  dueDay?: number;
  monthlyInstallment?: number;
};
export type FinanceBackupEntry = {
  id: string;
  profileId: string;
  book: 'personal' | 'business';
  date: string;
  kind: 'income' | 'expense' | 'buy' | 'sell' | 'transfer' | 'borrow' | 'debt_payment';
  description: string;
  category: string;
  amount: number;
  principalAmount?: number;
  account: string;
  accountId?: string;
  destinationAccountId?: string;
  assetType?: 'stock' | 'mutual_fund' | 'gold';
  symbol?: string;
  quantity?: number;
  unitPrice?: number;
};
export type FinanceBackupQuote = { price: number; currency: string; asOf: string; source: string };
export type FinanceBackupSnapshot = {
  profiles: FinanceBackupProfile[];
  entries: FinanceBackupEntry[];
  accounts?: FinanceBackupAccount[];
  quotes: Record<string, FinanceBackupQuote>;
};
export type FinanceCloudBackup = { snapshot: FinanceBackupSnapshot; updatedAt: string };

const TOKEN_KEY = 'fatih-finance-device-token-v1';
const CONSENT_KEY = 'fatih-finance-cloud-backup-enabled-v1';

export function isFinanceBackupEnabled() {
  return localStorage.getItem(CONSENT_KEY) === 'enabled';
}

export function enableFinanceBackup() {
  localStorage.setItem(CONSENT_KEY, 'enabled');
}

export function disableFinanceBackup() {
  localStorage.removeItem(CONSENT_KEY);
}

function getDeviceToken() {
  let token = localStorage.getItem(TOKEN_KEY);
  if (!token) {
    const bytes = crypto.getRandomValues(new Uint8Array(32));
    token = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
    localStorage.setItem(TOKEN_KEY, token);
  }
  return token;
}

async function requestBackup<T>(method: 'GET' | 'PUT', body?: object): Promise<T> {
  const response = await fetch('/api/finance-backup', {
    method,
    headers: {
      Authorization: `Bearer ${getDeviceToken()}`,
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const result = await response.json() as { error?: string } & T;
  if (!response.ok) throw new Error(result.error || 'Sinkronisasi backup gagal.');
  return result;
}

export async function pullFinanceBackup(): Promise<FinanceCloudBackup | null> {
  const result = await requestBackup<{ backup: FinanceCloudBackup | null }>('GET');
  return result.backup;
}

export async function pushFinanceBackup(snapshot: FinanceBackupSnapshot): Promise<FinanceCloudBackup> {
  const result = await requestBackup<{ backup: FinanceCloudBackup }>('PUT', { snapshot });
  return result.backup;
}
