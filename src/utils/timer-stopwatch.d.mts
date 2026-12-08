export const MAX_TIMER_MS: number;
export function validateDuration(minutes: number, seconds: number): boolean;
export function remainingMs(deadline: number, now?: number): number;
export function elapsedMs(startAt: number, pausedTotal?: number, now?: number): number;
export function formatDuration(milliseconds: number): string;
