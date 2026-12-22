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
const script = source.replace(/^ +/gm, '').replace('__ILOGBOOK_FORMS__', () => definitions);
export const bookmark = 'javascript:' + encodeURIComponent(script);

export function rowPacket(sheet: string, number: number, values: Record<string, string>) {
  const keys = Object.keys(forms[sheet].fields);
  const row = Object.fromEntries(keys.filter((key) => values[key]?.trim()).map((key) => [key, values[key]]));
  return JSON.stringify({ format: 'fwt-ilogbook-1', sheet, number, time: Date.now(), row });
}
