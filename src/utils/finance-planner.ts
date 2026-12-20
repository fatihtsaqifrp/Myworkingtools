export type Goal = {
  id: string;
  name: string;
  cost: number;
  base: string;
  deadline: string;
  inflation: number;
  priority: number;
  records: { date: string; amount: number; note: string }[];
};
type Account = { id: string; balance: number; accountType?: string; monthlyInstallment?: number };
type Entry = {
  date: string;
  kind: string;
  amount: number;
  accountId?: string;
  category: string;
  destinationAccountId?: string;
};
export type Ledger = { today: string; accounts: Account[]; entries: Entry[] };

function monthIndex(date: string) {
  return Number(date.slice(0, 4)) * 12 + Number(date.slice(5, 7));
}

export function projection(goal: Goal, month: string) {
  // Preserve the original price date as the deadline approaches.
  const years = Math.max(0, monthIndex(goal.deadline) - monthIndex(goal.base)) / 12;
  const target = Math.round(goal.cost * (1 + goal.inflation / 100) ** years);
  const saved = goal.records.reduce((sum, record) => sum + record.amount, 0);
  const paid = goal.records.reduce((sum, record) => sum + (record.date.startsWith(month) ? record.amount : 0), 0);
  const remaining = Math.max(0, target - saved);
  const months = Math.max(0, monthIndex(goal.deadline) - monthIndex(month));
  // Current month and deadline month are both available for deposits.
  const due = Math.min(remaining, Math.max(0, Math.ceil((target - saved + paid) / (months + 1)) - paid));
  return { target, saved, remaining, months, paid, due };
}

export function makePlan({ today, accounts, entries }: Ledger, goals: Goal[]) {
  const month = today.slice(0, 7);
  const cashAccounts = accounts.filter((a) => !a.accountType || a.accountType === 'cash');
  const cashIds = new Set(cashAccounts.map((a) => a.id));
  const cash = Math.floor(cashAccounts.reduce((sum, a) => sum + a.balance, 0));
  const debts = accounts.filter((a) => !cashIds.has(a.id));
  const recent = entries.filter(
    (e) =>
      e.date <= today &&
      monthIndex(month) - monthIndex(e.date) < 3 &&
      ['income', 'expense', 'buy', 'debt_payment'].includes(e.kind),
  );
  const span = recent.reduce((n, e) => Math.max(n, monthIndex(month) - monthIndex(e.date) + 1), 1);
  const average = (kind: string) =>
    Math.round(recent.reduce((sum, e) => sum + (e.kind === kind ? e.amount : 0), 0) / span);
  const income = average('income');
  const spending = average('expense');
  const investing = average('buy');
  // Card purchases already count as expenses. Only count additional card servicing.
  const service = debts.reduce((total, debt) => {
    const paid = recent.reduce(
      (sum, e) => sum + (e.kind === 'debt_payment' && e.destinationAccountId === debt.id ? e.amount : 0),
      0,
    );
    const billed = recent.reduce(
      (sum, e) => sum + (e.kind === 'expense' && e.accountId === debt.id ? e.amount : 0),
      0,
    );
    const scheduled = debt.balance > 0 ? (debt.monthlyInstallment ?? 0) : 0;
    return total + Math.max(0, Math.max(scheduled, paid / span) - billed / span);
  }, 0);
  const debtCost = Math.round(service);
  const surplus = income - spending - investing - debtCost;
  const sorted = goals
    .map((goal) => ({ goal, ...projection(goal, month) }))
    .sort((a, b) => a.goal.priority - b.goal.priority || a.goal.deadline.localeCompare(b.goal.deadline));
  const reserved = sorted.reduce((sum, row) => sum + row.saved, 0);
  const free = cash - reserved;
  const deposited = sorted.reduce((sum, row) => sum + Math.max(0, row.paid), 0);
  const needed = sorted.reduce((sum, row) => sum + row.due, 0);
  const budget = Math.max(0, Math.min(free, surplus - deposited));
  let left = budget;
  const rows = sorted.map((row) => {
    const suggested = Math.min(left, row.due);
    left -= suggested;
    const next = row.months ? Math.ceil((row.remaining - suggested) / row.months) : 0;
    return { ...row, suggested, next };
  });
  return {
    month,
    span,
    income,
    spending,
    investing,
    debtCost,
    surplus,
    free,
    reserved,
    deposited,
    needed,
    budget,
    rows,
  };
}
