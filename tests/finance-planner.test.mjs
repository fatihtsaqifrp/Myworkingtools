import assert from 'node:assert/strict';
import test from 'node:test';
import { makePlan, projection } from '../src/utils/finance-planner.ts';

const goal = {
  id: 'a',
  name: 'Rumah',
  cost: 10000000,
  base: '2026-12',
  deadline: '2028-12',
  inflation: 10,
  priority: 1,
  records: [],
};
test('inflation stays anchored, deposits and withdrawals adjust monthly requirement', () => {
  const start = projection(goal, '2026-12');
  assert.equal(start.target, 12100000);
  assert.equal(start.due, 484000);
  const updated = {
    ...goal,
    records: [
      { date: '2026-12-10', amount: 500000 },
      { date: '2026-12-11', amount: -100000 },
    ],
  };
  assert.equal(projection(updated, '2026-12').due, 84000);
  assert.equal(projection(updated, '2027-01').due, 487500);
  assert.equal(projection(updated, '2029-01').due, 11700000);
});
test('uses cash, priorities, average expenses and loan commitments without counting card purchases twice', () => {
  const ledger = {
    today: '2026-12-20',
    accounts: [
      { id: 'cash', balance: 600000 },
      { id: 'loan', accountType: 'loan', balance: 2000000, monthlyInstallment: 400000 },
      { id: 'card', accountType: 'credit_card', balance: 0 },
    ],
    entries: [
      { date: '2026-10-01', kind: 'income', amount: 4500000 },
      { date: '2026-12-01', kind: 'expense', amount: 900000, accountId: 'card' },
      { date: '2026-12-02', kind: 'debt_payment', amount: 900000, destinationAccountId: 'card' },
      { date: '2026-12-02', kind: 'debt_payment', amount: 300000, destinationAccountId: 'loan' },
      { date: '2026-12-03', kind: 'borrow', amount: 6000000 },
      { date: '2026-12-04', kind: 'transfer', amount: 6000000 },
      { date: '2026-12-25', kind: 'income', amount: 5000000 },
      { date: '2026-09-30', kind: 'income', amount: 5000000 },
    ],
  };
  const important = { ...goal, id: 'b', priority: 0, records: [{ date: '2026-12-10', amount: 100000 }] };
  const plan = makePlan(ledger, [goal, important]);
  assert.equal(plan.surplus, 800000);
  assert.equal(plan.free, 500000);
  assert.deepEqual(
    plan.rows.map((r) => r.suggested),
    [384000, 116000],
  );
  ledger.accounts[0].balance = 0;
  assert.equal(makePlan(ledger, [important]).budget, 0);
});
