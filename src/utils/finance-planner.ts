export type Goal = {
  id: string;
  name: string;
  cost: number;
  base: string;
  deadline: string;
  inflation: number;
  priority: number;
  records: { date: string; amount: number; note: string; location?: string; locationName?: string }[];
};
type Account = { name: string; id: string; balance: number; accountType?: string; monthlyInstallment?: number };
type Entry = {
  date: string;
  kind: string;
  amount: number;
  accountId?: string;
  category: string;
  destinationAccountId?: string;
};
export type Ledger = {
  positions?: { key: string; label: string; cost: number }[];
  today: string;
  accounts: Account[];
  entries: Entry[];
};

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

export function makePlan({ today, accounts, entries, positions = [] }: Ledger, goals: Goal[]) {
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
  // Legacy allocations are pooled cash until released. Asset purchases already reduced cash.
  const locations = [
    ...cashAccounts.map((a) => ({ id: 'cash:' + a.id, name: a.name, value: Math.floor(a.balance) })),
    ...positions.map((p) => ({ id: 'asset:' + p.key, name: p.label, value: Math.floor(p.cost) })),
  ];
  const allocated = new Map<string, number>();
  let invested = 0;
  let deposited = 0;
  const allocations = sorted.map((row) => {
    const amounts = new Map<string, { name: string; amount: number }>();
    let cashPaid = 0;
    for (const r of row.goal.records) {
      const id = r.location ?? 'legacy';
      if (id.startsWith('asset:')) invested += r.amount;
      else if (r.date.startsWith(month)) cashPaid += r.amount;
      allocated.set(id, (allocated.get(id) ?? 0) + r.amount);
      const name = locations.find((l) => l.id === id)?.name ?? r.locationName ?? 'Kas tanpa rekening';
      amounts.set(id, { name, amount: (amounts.get(id)?.amount ?? 0) + r.amount });
    }
    deposited += Math.max(0, cashPaid);
    return {
      ...row,
      held: Array.from(amounts, ([id, item]) => ({ id, ...item })).filter((item) => item.amount > 0),
    };
  });
  const free = cash - (reserved - invested);
  const available = locations
    .map((l) => ({ ...l, amount: Math.max(0, l.value - (allocated.get(l.id) ?? 0)) }))
    .filter((l) => l.amount > 0)
    .sort((a, b) => b.amount - a.amount);
  const sources = available.filter((l) => l.id.startsWith('cash:')).map((l) => ({ ...l }));
  const shortfalls = Array.from(allocated)
    .filter(
      ([id, amount]) => id !== 'legacy' && amount > (locations.find((l) => l.id === id)?.value ?? 0) && amount > 0,
    )
    .map(([id]) => id);

  const needed = sorted.reduce((sum, row) => sum + row.due, 0);
  const budget = Math.max(0, Math.min(free, surplus - deposited));
  let left = budget;
  const rows = allocations.map((row) => {
    const suggested = Math.min(left, row.due);
    left -= suggested;
    const next = row.months ? Math.ceil((row.remaining - suggested) / row.months) : 0;
    let unassigned = suggested;
    const funding = [];
    for (const source of sources) {
      if (!unassigned) break;
      const amount = Math.min(source.amount, unassigned);
      if (amount > 0) funding.push({ id: source.id, name: source.name, amount });
      source.amount -= amount;
      unassigned -= amount;
    }
    return { ...row, suggested, next, funding };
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
    invested,
    available,
    shortfalls,
    deposited,
    needed,
    budget,
    rows,
  };
}
