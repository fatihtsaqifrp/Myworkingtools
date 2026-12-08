export const TODO_HABITS_KEY: string;
export const TODO_HABITS_VERSION: number;
export const TODO_LIMITS: { tasks: number; habits: number };
export interface TodoTask { id: string; title: string; dueDate: string; priority: 'low' | 'medium' | 'high'; tag: string; done: boolean; }
export interface Habit { id: string; name: string; dates: string[]; }
export interface TodoData { version: number; tasks: TodoTask[]; habits: Habit[]; }
export function validateTodoData(value: unknown): value is TodoData;
export function parseTodoData(raw: string): TodoData;
export function calculateStreak(dates: string[], today: string): number;
export function exportTasksCsv(tasks: TodoTask[], habits?: Habit[]): string;
