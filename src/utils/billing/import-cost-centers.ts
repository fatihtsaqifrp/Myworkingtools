import { addressKey, costCenterKey, type Address, type AddressFile, type CostCenter, type MailingState } from '../smart-mailing/model.ts';
import { importAddresses } from '../smart-mailing/storage.ts';
import { costCenterCode } from './master.ts';

function clinicCode(address: Address) {
  const alias = address.fields.alias?.trim() ?? '';
  const number = /^(?:KF[.\s-]*)?(\d{3,4})$/i.exec(alias)?.[1];
  const name = address.fields.companyName ?? '';
  return number ? `KF.${number}` : costCenterCode({ costCenter: '', clinic: name });
}

function sourcesFor(address: Address) {
  return address.sources.flatMap(({ url, cells }) => url && cells ? [JSON.stringify([url, cells])] : []);
}

function indexContacts(addresses: Address[], keysFor: (address: Address) => string[]) {
  const index = new Map<string, Address | null>();
  for (const address of addresses) {
    for (const key of keysFor(address)) {
      if (!index.has(key)) index.set(key, address);
      else if (index.get(key)?.id !== address.id) index.set(key, null);
    }
  }
  return index;
}

export function importCostCenters(state: MailingState, file: AddressFile) {
  const existing = state.costCenters ?? {};
  const candidates = new Map<string, Address | null>();
  for (const address of file.addresses) {
    if (!address.roles.includes('sender')) continue;
    const code = costCenterKey(clinicCode(address));
    if (!code) continue;
    if (!candidates.has(code)) candidates.set(code, address);
    else {
      const previous = candidates.get(code);
      if (previous && addressKey(previous) !== addressKey(address)) candidates.set(code, null);
    }
  }

  const exact = indexContacts(state.addresses, (address) => [addressKey(address)]);
  const sources = indexContacts(state.addresses, sourcesFor);
  const missing = new Map<string, Address>();
  const matched = new Map<string, Address>();
  const added: Record<string, CostCenter> = {};
  let skipped = 0;
  let ambiguous = 0;

  for (const [code, candidate] of candidates) {
    if (Object.hasOwn(existing, code)) {
      skipped++;
      continue;
    }
    if (!candidate) {
      ambiguous++;
      continue;
    }

    // Stable source references also find contacts edited after the first import.
    const identity = addressKey(candidate);
    const identities = sourcesFor(candidate).map((key) => sources.get(key)).filter((item) => item !== undefined);
    const contact = exact.get(identity);
    const references = contact === undefined ? identities : [contact];
    if (references.some((item) => item === null) || new Set(references.map((item) => item?.id)).size > 1) {
      ambiguous++;
      continue;
    }
    const previous = references[0];
    if (previous) matched.set(code, previous);
    else missing.set(code, candidate);
  }

  if (!missing.size && !matched.size) return { state, added: 0, skipped, ambiguous };
  const imported = missing.size
    ? importAddresses(state, { version: 1, addresses: [...missing.values()] })
    : state;
  const importedByKey = new Map(imported.addresses.map((address) => [addressKey(address), address]));
  for (const [code, candidate] of missing) {
    const contact = importedByKey.get(addressKey(candidate));
    if (contact) matched.set(code, contact);
  }

  const issuers = new Set<string>();
  for (const [code, contact] of matched) {
    added[code] = { code, issuerId: contact.id, collectorId: '', termDays: null };
    if (!contact.roles.includes('sender')) issuers.add(contact.id);
  }
  const addresses = issuers.size
    ? imported.addresses.map((address) => issuers.has(address.id) ? { ...address, roles: [...address.roles, 'sender' as const] } : address)
    : imported.addresses;

  return {
    state: { ...imported, addresses, costCenters: { ...existing, ...added } },
    added: matched.size,
    skipped,
    ambiguous,
  };
}
