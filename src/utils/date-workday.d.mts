export function parseCalendarDate(value: string): Date;
export function dateDifference(start: string, end: string): { days: number; direction: number };
export interface WorkdayOptions { weekends?: number[]; holidays?: string[]; }
export function addBusinessDays(start: string, amount: number, options?: WorkdayOptions): string;
export function countBusinessDaysInclusive(start: string, end: string, options?: WorkdayOptions): number;
