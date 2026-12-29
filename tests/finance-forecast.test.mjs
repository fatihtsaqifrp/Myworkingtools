import assert from 'node:assert/strict';
import test from 'node:test';
import { calculateFinanceForecast, validForecastArchive, flowTotals } from '../src/utils/finance-forecast.ts';

const income = (date, amount) => ({ date, amount, kind: 'income' });

test('sparse monthly history leaves gaps, shows the partial month, and produces no estimates', () => {
  const data = calculateFinanceForecast([
    income('2026-11-15', 3_000_000),
    income('2026-12-01', 2_000_000),
    income('2026-12-21', 900_000),
  ], 'monthly', '2026-12-09', '2026-12-31');

  assert.equal(data.observations, 1);
  assert.equal(data.history[3].amounts, null);
  assert.deepEqual(data.history.at(-1), {
    key: '2026-12', partial: true, amounts: { income: 2_000_000, expense: 0 },
  });
  assert.deepEqual(data.predictions.map(({ key }) => key), ['2027-01', '2027-02', '2027-03']);
  assert.ok(data.predictions.every(({ income, expense }) => income === null && expense === null));
});

test('monthly drift uses four consecutive complete periods and skips the unfinished month', () => {
  const data = calculateFinanceForecast([
    income('2026-08-20', 100), income('2026-09-20', 200), income('2026-10-20', 300),
    income('2026-11-20', 400), income('2026-12-01', 5),
  ], 'monthly', '2026-12-09');

  assert.deepEqual(data.predictions.map(({ income }) => income.value), [600, 700, 800]);
  assert.equal(data.predictions[0].income.method, 'drift');
});

test('monthly mean excludes unrecorded months and uses a historical period end', () => {
  const data = calculateFinanceForecast([
    income('2026-06-10', 700), income('2026-08-20', 1000), income('2026-10-20', 400), income('2026-11-02', 3000),
  ], 'monthly', '2026-12-09', '2026-10-31');

  assert.deepEqual(data.predictions.map(({ income }) => income.value), [700, 700, 700]);
  assert.equal(data.predictions[0].income.method, 'mean');
  assert.equal(data.history.at(-1).partial, false);
});

test('daily forecast uses matching weekdays only and keeps unsupported future days blank', () => {
  const data = calculateFinanceForecast([
    income('2026-11-26', 100), income('2026-12-03', 300), income('2026-12-09', 2000),
    { date: '2026-12-03', kind: 'debt_payment', amount: 500, principalAmount: 300 },
  ], 'daily', '2026-12-09');

  assert.equal(data.history.at(-1).partial, true);
  assert.equal(data.predictions[0].key, '2026-12-10');
  assert.equal(data.predictions[0].income.value, 200);
  assert.equal(data.predictions[0].expense.value, 100);
  assert.ok(data.predictions.slice(1).every(({ income, expense }) => income === null && expense === null));
});

test('a snapshot freezes prior estimates while later entries affect actuals only', () => {
  const entries = [income('2026-12-09', 100), income('2026-12-16', 300), income('2026-12-23', 1200)];
  const data = calculateFinanceForecast(entries, 'daily', '2026-12-29', '2026-12-22');
  assert.equal(data.trainingStart, '2026-11-25');
  assert.equal(data.trainingEnd, '2026-12-22');
  assert.equal(data.predictions[0].income.value, 200);
  assert.equal(flowTotals(entries, true, '2026-12-29').get('2026-12-23').income, 1200);
  const snapshot = { book: 'personal', view: 'daily', savedAt: '2026-12-29T15:00:00Z', cutoff: data.cutoff, predictions: data.predictions };
  assert.ok(validForecastArchive([snapshot]));
  assert.ok(!validForecastArchive([{ ...snapshot, cutoff: '2026-02-31' }]));
  assert.ok(!validForecastArchive([{ ...snapshot, predictions: [] }]));
  assert.ok(!validForecastArchive([{ ...snapshot, predictions: Array(7).fill({ key: '2026-12-25', income: {}, expense: null }) }]));
});
