export type DocumentTemplate = { id: string; name: string; body: string };
export function templateFields(body: string): string[];
export function renderTemplate(body: string, values: Record<string, string>): string;
export function validateTemplateLibrary(value: unknown): boolean;
export function extractTemplateLibrary(raw: string | null): { version: 1; templates: DocumentTemplate[] };
