export type AgeResult = { years: number; months: number; days: number; totalDays: number; nextBirthday: string; daysUntilBirthday: number };
export function parseCalendarDate(value: string): { year: number; month: number; day: number; time: number };
export function calculateAge(birthDate: string, referenceDate: string): AgeResult;
