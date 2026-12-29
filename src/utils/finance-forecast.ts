export type ForecastView = 'daily' | 'monthly';
type Amounts = { income: number; expense: number };
type FlowField = keyof Amounts;
type LedgerEntry = { date: string; kind: string; amount: number; principalAmount?: number };
type ActualPoint = { key: string; amounts: Amounts | null; partial: boolean };
type Estimate = { value: number; observations: number; first: string; last: string; method: 'mean' | 'drift' };
type Prediction = { key: string; income: Estimate | null; expense: Estimate | null };

const dayOffset = (date: Date, days: number) => new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate() + days));
const monthOffset = (date: Date, months: number) => new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + months, 1));
const dateKey = (date: Date) => date.toISOString().slice(0, 10);

function estimate(points: ActualPoint[], field: FlowField, minimum: number, horizon?: number): Estimate | null {
  const observed = points.flatMap(({ key, amounts, partial }) =>
    amounts && !partial ? [{ key, value: amounts[field] }] : []);
  if (observed.length < minimum) return null;
  const first = observed[0];
  const last = observed[observed.length - 1];

  // Extrapolate a monthly trend only after three consecutive changes in the same direction.
  if (horizon !== undefined) {
    const recent = points.filter((point) => !point.partial).slice(-4);
    if (recent.length === 4 && recent.every((point) => point.amounts)) {
      const values = recent.map((point) => point.amounts![field]);
      const increases = values.slice(1).every((value, index) => value > values[index]);
      const decreases = values.slice(1).every((value, index) => value < values[index]);
      if (increases || decreases) {
        const drift = (values[3] - values[0]) / 3;
        return { value: Math.max(0, Math.round(values[3] + drift * horizon)), observations: 4, first: recent[0].key, last: recent[3].key, method: 'drift' };
      }
    }
  }
  const mean = observed.reduce((sum, point) => sum + point.value, 0) / observed.length;
  return { value: Math.round(mean), observations: observed.length, first: first.key, last: last.key, method: 'mean' };
}

export type SavedForecast = {
  book: 'personal' | 'business';
  view: ForecastView;
  cutoff: string;
  savedAt: string;
  predictions: Prediction[];
};

export function flowTotals(entries: LedgerEntry[], daily: boolean, cutoff: string, start = '') {
  const totals = new Map<string, Amounts>();

  for (const entry of entries) {
    if (entry.date > cutoff || entry.date < start) continue;
    if (entry.kind !== 'income' && entry.kind !== 'expense' && entry.kind !== 'debt_payment') continue;
    const expense = entry.kind === 'debt_payment' ? Math.max(0, entry.amount - (entry.principalAmount ?? entry.amount)) : entry.amount;
    const value = entry.kind === 'income' ? entry.amount : expense;
    if (!Number.isFinite(value) || value <= 0) continue;
    const key = daily ? entry.date : entry.date.slice(0, 7);
    const amounts = totals.get(key) ?? { income: 0, expense: 0 };
    amounts[entry.kind === 'income' ? 'income' : 'expense'] += value;
    totals.set(key, amounts);
  }

  return totals;
}

export function calculateFinanceForecast(entries: LedgerEntry[], view: ForecastView, today: string, periodEnd?: string) {
  const cutoff = periodEnd && periodEnd < today ? periodEnd : today;
  const end = new Date(`${cutoff}T00:00:00Z`);
  const daily = view === 'daily';
  const offset = daily ? dayOffset : monthOffset;
  const keyFor = (date: Date) => dateKey(date).slice(0, daily ? 10 : 7);
  const historyLength = daily ? 29 : 7;
  const firstKey = keyFor(offset(end, 1 - historyLength));
  const totals = flowTotals(entries, daily, cutoff, firstKey);

  const cutoffIsPartial = daily
    ? cutoff === today
    : cutoff === today || dateKey(dayOffset(end, 1)).slice(0, 7) === cutoff.slice(0, 7);
  const history = Array.from({ length: historyLength }, (_, index): ActualPoint => {
    const key = keyFor(offset(end, index - historyLength + 1));
    return { key, amounts: totals.get(key) ?? null, partial: index === historyLength - 1 && cutoffIsPartial };
  });
  const training = history.filter((point) => !point.partial).slice(daily ? -28 : -6);
  const predictions = Array.from({ length: daily ? 7 : 3 }, (_, index): Prediction => {
    const horizon = index + 1;
    const next = offset(end, horizon);
    const monthsFromLastClosedPeriod = daily ? undefined : horizon + Number(cutoffIsPartial);
    const samples = daily ? training.filter((point) => new Date(`${point.key}T00:00:00Z`).getUTCDay() === next.getUTCDay()) : training;
    return {
      key: keyFor(next),
      income: estimate(samples, 'income', daily ? 2 : 3, monthsFromLastClosedPeriod),
      expense: estimate(samples, 'expense', daily ? 2 : 3, monthsFromLastClosedPeriod),
    };
  });
  return {
    cutoff,
    trainingStart: training[0].key,
    trainingEnd: training[training.length - 1].key,
    history: history.slice(daily ? -7 : -6),
    observations: training.filter((point) => point.amounts).length,
    predictions,
  };
}

export function validForecastArchive(value: unknown): value is SavedForecast[] {
  if (!Array.isArray(value)) return false;
  const validKey = (key: unknown, daily: boolean) => {
    if (typeof key !== 'string' || key.length !== (daily ? 10 : 7)) return false;
    const date = new Date(key + (daily ? '' : '-01') + 'T00:00:00Z');
    return Number.isFinite(date.getTime()) && dateKey(date).startsWith(key);
  };
  return value.every((item: SavedForecast) => {
    if (!item || !['personal','business'].includes(item.book) || !['daily','monthly'].includes(item.view)
      || !validKey(item.cutoff, true) || typeof item.savedAt !== 'string' || !Number.isFinite(Date.parse(item.savedAt))) return false;
    const daily = item.view === 'daily';
    const validAmount = (estimate: Estimate | null) => estimate === null || (
      !!estimate && Number.isFinite(estimate.value) && estimate.value >= 0 && Number.isInteger(estimate.observations)
      && ['mean','drift'].includes(estimate.method) && validKey(estimate.first, daily) && validKey(estimate.last, daily)
    );
    return Array.isArray(item.predictions) && item.predictions.length === (daily ? 7 : 3)
      && item.predictions.every(point => point && validKey(point.key, daily) && validAmount(point.income) && validAmount(point.expense));
  });
}
