import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateStreak, exportTasksCsv, parseTodoData, TODO_HABITS_VERSION, validateTodoData } from '../src/utils/todo-habits.mjs';

test('validates and restores versioned task/habit data safely', () => {
  const value = { version: TODO_HABITS_VERSION, tasks: [{ id: 'a', title: 'Study', dueDate: '2026-12-10', priority: 'high', tag: 'school', done: false }], habits: [{ id: 'b', name: 'Read', dates: ['2026-12-08'] }] };
  assert.equal(validateTodoData(value), true);
  assert.deepEqual(parseTodoData(JSON.stringify(value)), value);
  assert.deepEqual(parseTodoData('{broken'), { version: 1, tasks: [], habits: [] });
  assert.equal(validateTodoData({ ...value, version: 2 }), false);
  assert.equal(validateTodoData({ ...value, tasks: [{ ...value.tasks[0], dueDate: '2026-02-31' }] }), false);
});

test('computes a current or yesterday-anchored streak in calendar dates', () => {
  assert.equal(calculateStreak(['2026-12-06', '2026-12-07', '2026-12-08'], '2026-12-08'), 3);
  assert.equal(calculateStreak(['2026-12-06', '2026-12-07'], '2026-12-08'), 2);
  assert.equal(calculateStreak(['2026-12-06'], '2026-12-08'), 0);
});

test('exports escaped UTF-8 CSV cells', () => {
  const csv = exportTasksCsv([{ id: '1', title: 'Say "hello"', dueDate: '', priority: 'low', tag: 'a,b', done: true }], [{ id: 'h', name: 'Read', dates: ['2026-12-08'] }]);
  assert.ok(csv.startsWith('\uFEFF'));
  assert.match(csv, /"task","Say ""hello"""/);
  assert.match(csv, /"habit","Read"/);
});
