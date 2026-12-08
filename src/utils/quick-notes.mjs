export const QUICK_NOTES_KEY = 'fwt.quick-notes.v1';
export const QUICK_NOTES_VERSION = 1;
export const QUICK_NOTES_LIMITS = { notes: 200, title: 160, body: 20_000, tags: 12 };

export function validateQuickNotes(value) {
  if (!value || value.version !== QUICK_NOTES_VERSION || !Array.isArray(value.notes) || value.notes.length > QUICK_NOTES_LIMITS.notes) return false;
  return value.notes.every((note) => note && typeof note.id === 'string' && typeof note.title === 'string' && note.title.trim().length > 0 && note.title.length <= QUICK_NOTES_LIMITS.title && typeof note.body === 'string' && note.body.length <= QUICK_NOTES_LIMITS.body && Array.isArray(note.tags) && note.tags.length <= QUICK_NOTES_LIMITS.tags && note.tags.every((tag) => typeof tag === 'string' && tag.trim() && tag.length <= 40) && typeof note.pinned === 'boolean' && Number.isFinite(Date.parse(note.updatedAt)));
}

export function parseQuickNotes(raw) {
  try { const value = JSON.parse(raw); return validateQuickNotes(value) ? value : { version: QUICK_NOTES_VERSION, notes: [] }; }
  catch { return { version: QUICK_NOTES_VERSION, notes: [] }; }
}

export function searchNotes(notes, query) {
  const needle = query.trim().toLocaleLowerCase();
  if (!needle) return [...notes].sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt.localeCompare(a.updatedAt));
  return notes.filter((note) => `${note.title} ${note.body} ${note.tags.join(' ')}`.toLocaleLowerCase().includes(needle))
    .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt.localeCompare(a.updatedAt));
}
