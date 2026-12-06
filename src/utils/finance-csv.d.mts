export type FinanceCsvAccount = { id: string; name: string; accountType?: 'cash' | 'credit_card' | 'loan' };
export type FinanceCsvRow = { line: number; date: string; kind: 'income' | 'expense'; description: string; category: string; amount: number; account: string; accountId: string };
export type FinanceCsvParseResult = { rows: FinanceCsvRow[]; errors: { line: number; message: string }[]; fatalError?: string };
export function parseFinanceCsv(text: string, accounts: FinanceCsvAccount[], defaultAccountId?: string): FinanceCsvParseResult;
export function financeCsvEntryKey(entry: { profileId: string; book: string; date: string; kind: string; description: string; category: string; amount: number; accountId?: string; account: string }): string;
export const FINANCE_CSV_TEMPLATE: string;
