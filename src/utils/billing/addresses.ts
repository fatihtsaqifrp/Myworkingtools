import { costCenterCode } from './master';
import { costCenterKey, type Address, type CostCenter } from '../smart-mailing/model';

const nameKey = (value: string) => value.normalize('NFKC').toLocaleLowerCase('id')
  .replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

export function indexBillingRecipients(addresses: Address[]) {
  const index = new Map<string, Address | null>();
  for (const entry of addresses) {
    if (!entry.roles.includes('recipient')) continue;
    for (const name of [entry.fields.companyName, entry.fields.alias]) {
      const key = nameKey(name ?? '');
      if (!key) continue;
      if (!index.has(key)) index.set(key, entry);
      else if (index.get(key)?.id !== entry.id) index.set(key, null);
    }
  }
  return (company: string) => index.get(nameKey(company));
}

export function billingAddressLine(entry?: Address | null) {
  if (!entry) return '';
  const { fields, embeddedFields } = entry;
  const line = ['address', 'building', 'district', 'city', 'province', 'postalCode', 'country'] as const;
  const pieces = line.map((key) => embeddedFields?.includes(key) ? '' : fields[key]?.trim()).filter(Boolean);
  return [...new Set(pieces)].join(', ');
}

export interface BillingAddressBook {
  issuer?: Address;
  centers?: Record<string, CostCenter>;
  contacts?: Map<string, Address>;
  recipient: (name: string) => Address | null | undefined;
}

export function billingContacts(addresses: BillingAddressBook | undefined, row: { costCenter: string; clinic: string }) {
  const code = costCenterCode(row);
  const key = costCenterKey(code);
  const numericCode = /^\d{3,4}$/.test(key) ? `KF.${key}` : '';
  const center = addresses?.centers?.[key] ?? (numericCode ? addresses?.centers?.[numericCode] : undefined);
  const issuer = (center ? addresses?.contacts?.get(center.issuerId) : undefined) ?? addresses?.issuer;
  const collector = center ? addresses?.contacts?.get(center.collectorId) : undefined;
  return { code, center, issuer, collector };
}
