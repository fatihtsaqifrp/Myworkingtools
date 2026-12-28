import test from 'node:test';
import assert from 'node:assert/strict';
import { breakdown, budgetRows, schedule } from '../src/utils/itinerary.ts';

test('actual costs replace estimates, including zero', () => {
  const stops = [{ cost: 100, actual: 0 }, { cost: 200, actual: 180 }, { cost: 50 }];
  assert.deepEqual(breakdown(stops), { estimated: 350, actual: 180, pending: 50, forecast: 230 });
});

test('legacy expenses count once under other and general costs stay off the agenda', () => {
  const stops = [
    { day: 1, cost: 80 },
    { day: 0, cost: 100, category: 'hotel', actual: 120 },
  ];
  const rows = budgetRows({ stops, limits: { hotel: 0 } });
  assert.equal(rows.find((r) => r.category === 'other').forecast, 80);
  assert.equal(rows.find((r) => r.category === 'hotel').limit, 0);
  assert.equal(
    rows.reduce((sum, r) => sum + r.forecast, 0),
    200,
  );
  assert.equal(schedule(stops, 1).items.length, 1);
});
