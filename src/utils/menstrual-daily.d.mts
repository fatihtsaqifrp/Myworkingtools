export type MenstrualDailyFlow = 'Tidak ada' | 'Bercak' | 'Ringan' | 'Sedang' | 'Deras';
export type MenstrualDailyLog = { date: string; flow: MenstrualDailyFlow; symptoms: string[]; note: string };
export const MENSTRUAL_DAILY_FLOW: MenstrualDailyFlow[];
export function validateMenstrualDailyLogs(value: unknown): MenstrualDailyLog[];
export function parseMenstrualDailyLogs(raw: string): MenstrualDailyLog[];
