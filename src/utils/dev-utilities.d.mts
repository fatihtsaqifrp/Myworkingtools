export function convertEpoch(value: string | number, unit?: 'auto' | 'seconds' | 'milliseconds'): { milliseconds: number; seconds: number; iso: string };
export function makeUuids(count?: number): string[];
export function parseCron(expression: string, options?: { from?: Date; limit?: number; maxYears?: number }): Date[];
