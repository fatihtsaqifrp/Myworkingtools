export const PROFESSION_OPTIONS: string[];
export function readToolIds(raw: string | null | undefined, validIds: string[], limit?: number): string[];
export function normalizeToolQuery(text: string): string;
export function rankToolMatch(title: string, description: string, group: string, query: string): number;
export function toolMatchesProfession(tool: { group: string }, profession: string): boolean;
