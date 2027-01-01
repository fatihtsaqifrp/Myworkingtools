import { clinicCostCenterCode, costCenterCode } from './master';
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

export function indexBillingClinicNames(addresses: Address[]) {
  const byCode = new Map<string, string | null>();
  const contacts = new Map(addresses.map((address) => [address.id, address]));
  const isClinic = (name: string) => /\b(?:klinik|labklin|laboratorium)\b/i.test(name);
  for (const address of addresses) {
    const name = address.fields.companyName?.trim();
    if (!address.roles.includes('sender') || !name || !isClinic(name)) continue;
    for (const value of [clinicCostCenterCode(address), address.fields.alias ?? '']) {
      const code = costCenterKey(value);
      if (code) byCode.set(code, byCode.has(code) && byCode.get(code) !== name ? null : name);
    }
  }
  return (center: CostCenter) => {
    const linkedName = contacts.get(center.issuerId)?.fields.companyName?.trim();
    return center.outletName?.trim()
      || byCode.get(costCenterKey(center.code))
      || byCode.get(costCenterKey(center.accountingCode ?? ''))
      || (linkedName && isClinic(linkedName) ? linkedName : '')
      || (isClinic(center.code) ? center.code : '');
  };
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

export function costCenterProfile(centers: Record<string, CostCenter> | undefined, center?: CostCenter) {
  const profile = center?.profileCode ? centers?.[costCenterKey(center.profileCode)] : undefined;
  return profile?.profileCode ? undefined : profile;
}

export function billingContacts(addresses: BillingAddressBook | undefined, row: { costCenter: string; clinic: string }) {
  const code = costCenterCode(row);
  const key = costCenterKey(code);
  const numericCode = /^\d{3,4}$/.test(key) ? `KF.${key}` : '';
  const centers = addresses?.centers;
  const direct = centers?.[key] ?? (numericCode ? centers?.[numericCode] : undefined);
  const matches = !direct && key && centers ? Object.values(centers).filter((entry) =>
    row.costCenter ? entry.accountingCode && costCenterKey(entry.accountingCode) === key
      : nameKey(entry.code) === nameKey(code)) : [];
  const center = direct ?? (matches.length === 1 ? matches[0] : undefined);
  const profile = costCenterProfile(addresses?.centers, center);
  const billingCenter = profile ? { ...profile, termDays: center?.termDays ?? profile.termDays } : center;
  const issuer = (billingCenter ? addresses?.contacts?.get(billingCenter.issuerId) : undefined) ?? addresses?.issuer;
  const collector = billingCenter ? addresses?.contacts?.get(billingCenter.collectorId) : undefined;
  return { code: center?.accountingCode ?? code, record: center, center: billingCenter, profile, issuer, collector, missingProfile: Boolean(center?.profileCode && !profile) };
}
