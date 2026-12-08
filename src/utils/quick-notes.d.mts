export const QUICK_NOTES_KEY: string;
export const QUICK_NOTES_VERSION: number;
export const QUICK_NOTES_LIMITS: { notes: number; title: number; body: number; tags: number };
export interface QuickNote { id: string; title: string; body: string; tags: string[]; pinned: boolean; updatedAt: string; }
export interface QuickNotesData { version: number; notes: QuickNote[]; }
export function validateQuickNotes(value: unknown): value is QuickNotesData;
export function parseQuickNotes(raw: string): QuickNotesData;
export function searchNotes(notes: QuickNote[], query: string): QuickNote[];
