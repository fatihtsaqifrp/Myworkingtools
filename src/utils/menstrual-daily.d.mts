export type MenstrualDailyFlow = 'Tidak ada' | 'Bercak' | 'Ringan' | 'Sedang' | 'Deras';
export type PadChange = { time: string; full: boolean };
export type MenstrualDailyLog = Partial<Record<WellbeingKey, string>> & { flowRecorded?: boolean; date: string; flow: MenstrualDailyFlow; symptoms: string[]; note: string; pain?: number; padChanges?: PadChange[] };
export const MENSTRUAL_DAILY_FLOW: MenstrualDailyFlow[];
export const MENSTRUAL_SYMPTOMS: string[];
export const PAD_CHECK_INTERVAL: number;
export function isPainScore(value: unknown): value is number;
export function hasRapidFullPads(changes: PadChange[], dayChanges: PadChange[]): boolean;
export function validateMenstrualDailyLogs(value: unknown): MenstrualDailyLog[];
export function parseMenstrualDailyLogs(raw: string): MenstrualDailyLog[];
export function menstrualTimeline(entries: { startDate: string; endDate: string; flow: MenstrualDailyFlow }[], logs: MenstrualDailyLog[]): {
  periods: { startDate: string; endDate: string; finished: boolean }[];
  flowOn: (date: string) => MenstrualDailyFlow | undefined;
};
export type WellbeingKey = 'mood' | 'energy' | 'sleep';
export const WELLBEING: Record<WellbeingKey, { label: string; options: string[] }>;
export type Counts = [string, number][];
export function dailyInsights(logs: MenstrualDailyLog[], start: string, end: string): {
  days: MenstrualDailyLog[]; painDays: number; meanPain: number | null; maxPain: number | null;
  changes: number; symptoms: Counts; wellbeing: { label: string; counts: Counts }[];
};
export function cycleReminder(date: string): string;
