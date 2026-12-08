export const MAX_TIMER_MS = 24 * 60 * 60 * 1000;
export function validateDuration(minutes, seconds) {
  if (!Number.isInteger(minutes) || !Number.isInteger(seconds) || minutes < 0 || seconds < 0 || seconds > 59) return false;
  const total = minutes * 60_000 + seconds * 1000;
  return total >= 1000 && total <= MAX_TIMER_MS;
}
export function remainingMs(deadline, now = Date.now()) { return Math.max(0, deadline - now); }
export function elapsedMs(startAt, pausedTotal = 0, now = Date.now()) { return Math.max(0, now - startAt + pausedTotal); }
export function formatDuration(milliseconds) {
  const seconds = Math.max(0, Math.ceil(milliseconds / 1000));
  const hours = Math.floor(seconds / 3600); const minutes = Math.floor(seconds % 3600 / 60); const rest = seconds % 60;
  return [hours, minutes, rest].map((value) => String(value).padStart(2, '0')).join(':');
}
