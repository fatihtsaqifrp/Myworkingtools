import { checkLabels } from './ilogbook-master';
import source from './ilogbook-bookmark.js?raw';
import settings from '../../Auto-ilogbook/ilogbook-auto/config/selectors.json';

const forms = Object.fromEntries(
  Object.entries(settings.sheets).map(([key, sheet]) => [key, { formUrl: sheet.formUrl, fields: sheet.fields }]),
);

// The bookmark is the same for every user. Workbook values never become script,
// HTML or part of the bookmark address.
const definitions = JSON.stringify(forms, (key, value) =>
  [
    'optionSelector',
    'triggerSelector',
    'triggerText',
    'searchSelector',
    'checkboxLabel',
    'checkboxSelector',
    'multi',
    'separator',
    'format',
  ].includes(key)
    ? undefined
    : value,
);
const script = source
  .replace(/^ *\/\/.*$/gm, '')
  .replace(/^ +/gm, '')
  .replace('__TOOLS_ORIGIN__', () => JSON.stringify(window.location.origin))
  .replace('__ILOGBOOK_FORMS__', () => definitions);
export const bookmark = 'javascript:' + encodeURIComponent(script);

function supportedRow(sheet: string, values: Record<string, string>) {
  const keys = Object.keys(forms[sheet].fields);
  return Object.fromEntries(keys.filter((key) => values[key]?.trim()).map((key) => [key, values[key]]));
}
export function rowPacket(sheet: string, number: number, values: Record<string, string>) {
  const row = supportedRow(sheet, checkLabels(values).row);
  return JSON.stringify({ format: 'fwt-ilogbook-1', sheet, number, time: Date.now(), row });
}

export function draftPacket(sheet: string, required: string[], entries: { number: number; row: Record<string, string> }[]) {
  const seen = new Map<string, number>();
  const log: string[] = [];
  const items = [];
  for (const { number, row: input } of entries) {
    const { row, rejected } = checkLabels(input);
    for (const label of rejected) log.push(`Baris ${number} · ${label} dilewati (di luar MASTER_ICD10)`);
    const missing = required.filter((key) => !row[key]?.trim() || row[key].trim() === '-');
    const selected = supportedRow(sheet, row);
    const signature = JSON.stringify(selected);
    if (missing.length || seen.has(signature)) {
      const reason = missing.length ? 'belum diisi · ' + missing.join(', ') : 'duplikat baris ' + seen.get(signature);
      log.push(`Baris ${number} dilewati · ${reason}`);
      continue;
    }
    seen.set(signature, number);
    items.push({ number, row: selected });
  }
  const text = JSON.stringify({ format: 'fwt-drafts-1', sheet, time: Date.now(), items });
  return { text, log, count: items.length };
}
