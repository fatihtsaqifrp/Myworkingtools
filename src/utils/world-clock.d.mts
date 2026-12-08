export const DEFAULT_ZONES: string[];
export function assertTimeZone(timeZone: string): string;
export function wallTimeToInstant(localDateTime: string, timeZone: string): { instant: Date; ambiguous: boolean };
export function getWorldTimes(instant?: Date, zones?: string[], locale?: string): Array<{ timeZone: string; label: string; short: string }>;
