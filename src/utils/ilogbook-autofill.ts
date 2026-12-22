import { requireMaster } from './ilogbook-master';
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
  .replace(/^ +/gm, '')
  .replace('__TOOLS_ORIGIN__', () => JSON.stringify(window.location.origin))
  .replace('__ILOGBOOK_FORMS__', () => definitions);
export const bookmark = 'javascript:' + encodeURIComponent(script);

function supportedRow(sheet: string, values: Record<string, string>) {
  const keys = Object.keys(forms[sheet].fields);
  return Object.fromEntries(keys.filter((key) => values[key]?.trim()).map((key) => [key, values[key]]));
}
export function rowPacket(sheet: string, number: number, values: Record<string, string>) {
  const row = supportedRow(sheet, requireMaster(values, 'Baris ' + number));
  return JSON.stringify({ format: 'fwt-ilogbook-1', sheet, number, time: Date.now(), row });
}

export function draftPacket(sheet: string, required: string[], entries: { number: number; row: Record<string, string> }[]) {
  const seen = new Map<string, number>();
  const items = entries.map(({ number, row: input }) => {
    const row = requireMaster(input, 'Baris ' + number);
    const missing = required.filter((key) => !row[key]?.trim() || row[key].trim() === '-');
    if (missing.length) throw new Error(`Baris ${number} belum lengkap. Periksa ${missing.join(', ')}.`);
    const selected = supportedRow(sheet, row);
    const signature = JSON.stringify(selected);
    if (seen.has(signature))
      throw new Error(`Baris ${number} sama dengan baris ${seen.get(signature)}. Periksa duplikat sebelum melanjutkan.`);
    seen.set(signature, number);
    return { number, row: selected };
  });
  return JSON.stringify({ format: 'fwt-drafts-1', sheet, time: Date.now(), items });
}
