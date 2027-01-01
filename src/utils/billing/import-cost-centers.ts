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

function importStandaloneCostCenters(state: MailingState, file: AddressFile) {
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

export function importCostCenters(state: MailingState, file: AddressFile) {
  const profile = file.billingProfile;
  if (!profile) return { ...importStandaloneCostCenters(state, file), linked: 0 };

  const profileKey = costCenterKey(profile.code);
  const previous = state.costCenters?.[profileKey];
  const fileContacts = new Map(file.addresses.map((address) => [address.id, address]));
  const issuer = fileContacts.get(profile.issuerAddressId);
  const collector = fileContacts.get(profile.collectorAddressId);
  if (!issuer || !collector) throw new Error('Kontak penerbit atau penagihan untuk master UB tidak ditemukan.');
  if (previous?.profileCode) throw new Error(`Cost center ${profile.code} sudah menggunakan master lain.`);

  const existingCodes = new Map(Object.entries(state.costCenters ?? {}).flatMap(([key, entry]) =>
    entry.accountingCode ? [[costCenterKey(entry.accountingCode), key] as const] : []));
  for (const [outlet, accountingCode] of Object.entries(profile.accountingCodes ?? {})) {
    const code = costCenterKey(accountingCode);
    if ((code !== outlet && state.costCenters?.[code]) || (existingCodes.has(code) && existingCodes.get(code) !== outlet)) {
      throw new Error(`Kode akuntansi ${code} sudah dipakai oleh cost center lain.`);
    }
  }
  const imported = importAddresses(state, { version: 1, addresses: file.addresses });
  const contactByKey = new Map(imported.addresses.map((contact) => [addressKey(contact), contact.id]));
  const centers = { ...imported.costCenters };
  const masterKeys = new Set(Object.values(centers).flatMap((entry) =>
    entry.profileCode ? [costCenterKey(entry.profileCode)] : []));
  const oldIssuer = state.addresses.find((contact) => contact.id === previous?.issuerId);
  const importedIssuer = contactByKey.get(addressKey(issuer));
  const legacyOffice = !masterKeys.has(profileKey) && oldIssuer && costCenterKey(oldIssuer.fields.companyName ?? '') === profileKey;
  centers[profileKey] = {
    code: previous?.code ?? profile.code,
    accountingCode: previous?.accountingCode,
    issuerId: (legacyOffice ? importedIssuer : previous?.issuerId) || importedIssuer || '',
    collectorId: previous?.collectorId || contactByKey.get(addressKey(collector)) || '',
    bank: previous?.bank || profile.bank,
    signer: previous?.signer || profile.signer,
    role: previous?.role || profile.role,
    termDays: previous?.termDays ?? null,
  };
  if (!centers[profileKey].issuerId || !centers[profileKey].collectorId) {
    throw new Error('Penerbit atau kontak penagihan master UB gagal ditautkan.');
  }

  const clinicContacts = new Map(file.addresses.filter((address) => address.roles.includes('sender'))
    .map((address) => [costCenterKey(clinicCode(address)), contactByKey.get(addressKey(address))]));
  let added = previous ? 0 : 1;
  let skipped = previous ? 1 : 0;
  let linked = 0;
  for (const key of new Set(profile.outletCodes.map(costCenterKey))) {
    const outlet = centers[key];
    if (outlet?.profileCode && costCenterKey(outlet.profileCode) !== profileKey) {
      throw new Error(`Cost center ${key} sudah menggunakan master ${outlet.profileCode}.`);
    }
    if (masterKeys.has(key)) {
      throw new Error(`Cost center ${key} sudah menjadi master bagi outlet lain.`);
    }
    if (!outlet) added++;
    else skipped++;
    if (!outlet?.profileCode) linked++;
    centers[key] = {
      ...(outlet ?? { code: key, collectorId: '', termDays: null }),
      issuerId: outlet?.issuerId || clinicContacts.get(key) || '',
      accountingCode: profile.accountingCodes?.[key] ?? outlet?.accountingCode,
      profileCode: centers[profileKey].code,
    };
  }
  return { state: { ...imported, costCenters: centers }, added, skipped, ambiguous: 0, linked };
}
