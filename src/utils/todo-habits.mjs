export const TODO_HABITS_KEY = 'fwt.todo-habits.v1';
export const TODO_HABITS_VERSION = 1;
export const TODO_LIMITS = { tasks: 500, habits: 100 };

function validDate(value) { if (value === '' || value === undefined) return true; if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false; const [y, m, d] = value.split('-').map(Number); const date = new Date(Date.UTC(y, m - 1, d)); return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d; }

export function validateTodoData(value) {
  if (!value || value.version !== TODO_HABITS_VERSION || !Array.isArray(value.tasks) || !Array.isArray(value.habits)) return false;
  if (value.tasks.length > TODO_LIMITS.tasks || value.habits.length > TODO_LIMITS.habits) return false;
  if (!value.tasks.every((task) => task && typeof task.id === 'string' && typeof task.title === 'string' && task.title.trim() && ['low', 'medium', 'high'].includes(task.priority) && typeof task.done === 'boolean' && validDate(task.dueDate))) return false;
  return value.habits.every((habit) => habit && typeof habit.id === 'string' && typeof habit.name === 'string' && habit.name.trim() && Array.isArray(habit.dates) && habit.dates.every((date) => validDate(date) && date));
}

export function parseTodoData(raw) {
  try { const data = JSON.parse(raw); return validateTodoData(data) ? data : { version: TODO_HABITS_VERSION, tasks: [], habits: [] }; }
  catch { return { version: TODO_HABITS_VERSION, tasks: [], habits: [] }; }
}

export function calculateStreak(dates, today) {
  const set = new Set(dates);
  const cursor = new Date(`${today}T00:00:00`);
  if (Number.isNaN(cursor.getTime())) return 0;
  if (!set.has(today)) cursor.setDate(cursor.getDate() - 1);
  let count = 0;
  while (set.has(`${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, '0')}-${String(cursor.getDate()).padStart(2, '0')}`)) {
    count += 1; cursor.setDate(cursor.getDate() - 1);
  }
  return count;
}

function csvCell(value) { return `"${String(value ?? '').replaceAll('"', '""')}"`; }
export function exportTasksCsv(tasks, habits = []) {
  const rows = [['type', 'title', 'dueDate', 'priority', 'tag', 'done', 'habitDates'], ...tasks.map((task) => ['task', task.title, task.dueDate, task.priority, task.tag, task.done ? 'true' : 'false', '']), ...habits.map((habit) => ['habit', habit.name, '', '', '', '', habit.dates.join(';')])];
  return `\uFEFF${rows.map((row) => row.map(csvCell).join(',')).join('\r\n')}`;
}
