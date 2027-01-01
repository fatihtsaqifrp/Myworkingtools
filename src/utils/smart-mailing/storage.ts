import {
  ADDRESS_FIELDS, ELEMENT_KINDS, MODES, addressKey, costCenterKey, freshState, id,
  type Address, type AddressFile, type AssetMetadata, type Binding, type JobSnapshot,
  type MailingState, type Paper, type Source, type Template, type Typography,
} from './model.ts';

export const MAILING_KEY = 'smart-mailing:v1:workspace';
const object = (value: unknown): value is Record<string, unknown> => Boolean(value && typeof value === 'object' && !Array.isArray(value));
const str = (value: unknown, max = 40_000): value is string => typeof value === 'string' && value.length <= max;
const num = (value: unknown, min: number, max: number): value is number => typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max;
const bool = (value: unknown) => typeof value === 'boolean';
const oneOf = (value: unknown, values: readonly unknown[]) => values.includes(value);
const list = (value: unknown, limit: number, validate: (item: unknown) => boolean) => Array.isArray(value) && value.length <= limit && value.every(validate);
const integer = (value: unknown, min: number, max: number) => num(value, min, max) && Number.isInteger(value);
const color = (value: unknown) => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value);
const date = (value: unknown) => str(value, 40) && Number.isFinite(Date.parse(value));
const key = (value: unknown) => str(value, 500) && Boolean(value.trim());
const hasUniqueIds = (values: { id: string }[]) => new Set(values.map((value) => value.id)).size === values.length;
const safeUrl = (value: unknown) => str(value, 2000) && /^https:\/\/[^\s]+$/i.test(value);

function validSource(value: unknown): value is Source {
  return object(value) && str(value.file, 500) && (value.sheet === undefined || str(value.sheet, 300))
    && (value.cells === undefined || str(value.cells)) && (value.raw === undefined || str(value.raw, 200_000))
    && (value.url === undefined || safeUrl(value.url)) && (value.searchedAt === undefined || date(value.searchedAt));
}

export function validAddress(value: unknown): value is Address {
  return object(value) && key(value.id) && object(value.fields) && str(value.fields.companyName, 1000) && Boolean(value.fields.companyName.trim())
    && Object.entries(value.fields).every(([field, text]) => oneOf(field, ADDRESS_FIELDS) && str(text))
    && list(value.roles, 2, (role) => oneOf(role, ['sender', 'recipient'])) && (value.roles as unknown[]).length > 0
    && bool(value.favorite) && oneOf(value.verification, ['unverified', 'review', 'verified'])
    && list(value.sources, 5000, validSource) && (value.embeddedFields === undefined || list(value.embeddedFields, ADDRESS_FIELDS.length, (field) => oneOf(field, ADDRESS_FIELDS)))
    && date(value.createdAt) && date(value.updatedAt) && (value.lastUsedAt === undefined || date(value.lastUsedAt));
}

function validStyle(value: unknown, complete = false): value is Typography {
  const checks: Record<keyof Typography, (item: unknown) => boolean> = {
    family: (item) => str(item, 300), size: (item) => num(item, 6, 72), weight: (item) => oneOf(item, [400, 700]),
    italic: bool, underline: bool, color, lineHeight: (item) => num(item, 0.5, 4),
    letterSpacing: (item) => num(item, -2, 15), paragraphSpacing: (item) => num(item, 0, 40),
    align: (item) => oneOf(item, ['left', 'center', 'right']), casing: (item) => oneOf(item, ['original', 'upper', 'lower']),
  };
  return object(value) && (!complete || Object.keys(value).length === Object.keys(checks).length)
    && Object.entries(value).every(([field, item]) => Object.hasOwn(checks, field) && checks[field as keyof Typography](item));
}

function validBinding(value: unknown): value is Binding {
  return object(value) && key(value.id) && str(value.text) && str(value.prefix) && str(value.suffix)
    && str(value.fallback) && bool(value.visible) && validStyle(value.style)
    && (value.preserveLines === undefined || bool(value.preserveLines));
}

export function validTemplate(value: unknown): value is Template {
  return object(value) && key(value.id) && key(value.name) && num(value.width, 1, 1500) && num(value.height, 1, 1500)
    && validStyle(value.style, true) && oneOf(value.mode, MODES)
    && oneOf(value.overflow, ['wrap', 'expand', 'shrink', 'manual']) && num(value.minimumSize, 6, 72)
    && list(value.elements, 100, (element) => object(element) && key(element.id) && oneOf(element.kind, ELEMENT_KINDS)
      && num(element.x, -1500, 1500) && num(element.y, -1500, 1500) && num(element.width, 1, 1500)
      && num(element.height, 1, 1500) && list(element.padding, 4, (item) => num(item, 0, 200)) && (element.padding as unknown[]).length === 4
      && num(element.margin, 0, 200) && num(element.rotation, -360, 360) && num(element.borderWidth, 0, 30)
      && oneOf(element.borderStyle, ['solid', 'dashed', 'dotted']) && color(element.borderColor)
      && num(element.radius, 0, 200) && (element.background === 'transparent' || color(element.background))
      && oneOf(element.vertical, ['top', 'middle', 'bottom']) && bool(element.visible) && bool(element.locked)
      && integer(element.zIndex, -1000, 1000) && validStyle(element.style) && list(element.bindings, 100, validBinding)
      && hasUniqueIds(element.bindings as Binding[]) && (element.assetId === undefined || key(element.assetId)))
    && hasUniqueIds(value.elements as Template['elements']);
}

function validPaper(value: unknown): value is Paper {
  return object(value) && str(value.size, 100) && num(value.width, 1, 1500) && num(value.height, 1, 1500)
    && bool(value.landscape) && list(value.margins, 4, (item) => num(item, 0, 500)) && (value.margins as unknown[]).length === 4
    && num(value.gapX, 0, 500) && num(value.gapY, 0, 500) && num(value.slotWidth, 0, 1500) && num(value.slotHeight, 0, 1500)
    && integer(value.columns, 0, 100) && integer(value.rows, 0, 100) && integer(value.startColumn, 1, 100)
    && integer(value.startRow, 1, 100) && num(value.offsetX, -500, 500) && num(value.offsetY, -500, 500)
    && oneOf(value.order, ['rows', 'columns']) && bool(value.cutMarks) && bool(value.borders)
    && oneOf(value.duplex, ['long', 'short', 'manual-long', 'manual-short']);
}

export const validAsset = (value: unknown): value is AssetMetadata => object(value) && key(value.id) && key(value.name) && oneOf(value.format, ['ttf', 'otf', 'png', 'jpg']);
const copies = (value: unknown) => integer(value, 0, 5000);

function validSnapshot(value: unknown): value is JobSnapshot {
  return object(value) && date(value.date) && (value.english === undefined || bool(value.english)) && validTemplate(value.template) && validPaper(value.paper)
    && oneOf(value.mode, MODES) && list(value.shipments, 5000, (shipment) => object(shipment)
      && (shipment.recipient === undefined || validAddress(shipment.recipient)) && (shipment.sender === undefined || validAddress(shipment.sender))
      && copies(shipment.copies) && copies(shipment.senderCopies) && str(shipment.group));
}

const validReport = (value: unknown) => object(value) && ['found', 'processed', 'duplicates'].every((field) => integer(value[field], 0, 100_000))
  && list(value.review, 10_000, (review) => object(review) && str(review.reason, 100) && validSource(review.source));

const validAccountingCode = (value: unknown) => str(value, 160) && key(value);

function validAccountingCodes(value: unknown, codes: Set<string>, master: string) {
  if (value === undefined) return true;
  if (!object(value)) return false;
  const assigned = new Set<string>();
  for (const [outlet, rawCode] of Object.entries(value)) {
    const key = costCenterKey(outlet);
    if (!codes.has(key) || key !== outlet || typeof rawCode !== 'string' || !validAccountingCode(rawCode)) return false;
    const code = costCenterKey(rawCode);
    if (code === master || assigned.has(code) || (codes.has(code) && code !== key)) return false;
    assigned.add(code);
  }
  return true;
}


function validBillingProfile(value: unknown, addresses: Address[]) {
  if (!object(value) || typeof value.code !== 'string' || !key(value.code)
    || typeof value.issuerAddressId !== 'string' || !key(value.issuerAddressId)
    || typeof value.collectorAddressId !== 'string' || !key(value.collectorAddressId)
    || !str(value.bank, 160) || !str(value.signer, 160) || !str(value.role, 160)
    || !Array.isArray(value.outletCodes) || value.outletCodes.length === 0 || value.outletCodes.length > 10_000) return false;
  const code = costCenterKey(value.code);
  const contacts = new Map(addresses.map((address) => [address.id, address]));
  return hasUniqueIds(addresses)
    && Boolean(contacts.get(value.issuerAddressId)?.roles.includes('sender'))
    && contacts.has(value.collectorAddressId)
    && value.outletCodes.every((entry) => typeof entry === 'string' && key(entry) && costCenterKey(entry) !== code)
    && validAccountingCodes(value.accountingCodes, new Set(value.outletCodes.map(costCenterKey)), code);
}

export function validAddressFile(value: unknown): value is AddressFile {
  return object(value) && value.version === 1 && list(value.addresses, 10_000, validAddress)
    && (value.seedVersion === undefined || key(value.seedVersion)) && (value.report === undefined || validReport(value.report))
    && (value.billingProfile === undefined || validBillingProfile(value.billingProfile, value.addresses as Address[]));
}

export function migrateMailingState(value: unknown): MailingState {
  if (!object(value) || value.version !== 1) throw new Error('Unsupported Smart Mailing storage version.');
  const settings = value.settings;
  if (!list(value.addresses, 10_000, validAddress) || !hasUniqueIds(value.addresses as Address[])
    || (value.costCenters !== undefined && (!object(value.costCenters)
      || !Object.entries(value.costCenters).every(([id, entry]) => object(entry)
        && key(entry.code) && costCenterKey(String(entry.code)) === id
        && str(entry.issuerId, 500) && str(entry.collectorId, 500)
        && (entry.termDays === null || integer(entry.termDays, 0, 365))
        && (entry.bank === undefined || str(entry.bank, 160))
        && (entry.signer === undefined || str(entry.signer, 160))
        && (entry.role === undefined || str(entry.role, 160))
        && (entry.accountingCode === undefined || validAccountingCode(entry.accountingCode))
        && (entry.outletName === undefined || str(entry.outletName, 1000))
        && (entry.profileCode === undefined || (typeof entry.profileCode === 'string' && key(entry.profileCode)
          && costCenterKey(entry.profileCode) !== id)))))
    || !list(value.groups, 1000, (group) => object(group) && key(group.id) && key(group.name) && list(group.addressIds, 10_000, key))
    || !list(value.templates, 1000, validTemplate) || !hasUniqueIds(value.templates as Template[])
    || !object(settings) || !['senderId', 'templateId', 'defaultSenderId', 'defaultTemplateId'].every((field) => str(settings[field], 500))
    || !validPaper(settings.paper) || !oneOf(settings.mode, MODES) || !copies(settings.copies) || !copies(settings.senderCopies)
    || !oneOf(settings.groupBy, ['companyName', 'branch', 'sender', 'group'])
    || !list(value.paperPresets, 1000, (preset) => object(preset) && key(preset.name) && validPaper(preset.paper))
    || !list(value.printerPresets, 1000, (preset) => object(preset) && key(preset.name) && num(preset.x, -500, 500) && num(preset.y, -500, 500))
    || !list(value.history, 1000, (job) => object(job) && key(job.id) && validSnapshot(job.snapshot)
      && (job.createdAt === undefined || date(job.createdAt)) && integer(job.pages, 1, 10_000) && oneOf(job.status, ['generated', 'print-requested', 'printed']))
    || !list(value.batches, 1000, (batch) => object(batch) && key(batch.id) && key(batch.name) && validSnapshot(batch.snapshot))
    || !list(value.assets, 1000, validAsset) || !list(value.seedVersions, 1000, key)
    || !list(value.seedKeys, 20_000, (seed) => str(seed, 500_000))
    || (value.report !== undefined && !validReport(value.report))) throw new Error('Invalid Smart Mailing workspace.');
  return value as MailingState;
}

export function loadMailing(storage: Pick<Storage, 'getItem'>) {
  const raw = storage.getItem(MAILING_KEY);
  return raw === null ? freshState() : migrateMailingState(JSON.parse(raw));
}

// A single storage write commits records, seed ledger and report together.
export function updateMailing(storage: Storage, update: (current: MailingState) => MailingState) {
  const current = loadMailing(storage);
  const next = update(current);
  if (next !== current) storage.setItem(MAILING_KEY, JSON.stringify(migrateMailingState(next)));
  return next;
}

export function importAddresses(state: MailingState, file: AddressFile) {
  if (!validAddressFile(file)) throw new Error('Invalid address file.');
  if (file.seedVersion && state.seedVersions.includes(file.seedVersion)) return state;
  const existing = new Map(state.addresses.map((address) => [addressKey(address), address]));
  const seedKeys = new Set(state.seedKeys);
  const additions: Address[] = [];
  const importedAt = new Date().toISOString();
  const roleChanges = new Map<string, Address>();
  for (const incoming of file.addresses) {
    const identity = addressKey(incoming);
    if (file.seedVersion && seedKeys.has(identity)) continue;
    if (file.seedVersion) seedKeys.add(identity);
    const previous = existing.get(identity);
    if (!previous) {
      const address = incoming.createdAt === '1970-01-01T00:00:00.000Z'
        ? { ...incoming, id: id(), createdAt: importedAt, updatedAt: importedAt }
        : { ...incoming, id: id() };
      additions.push(address);
      existing.set(identity, address);
    } else if (!file.seedVersion && incoming.roles.some((role) => !previous.roles.includes(role))) {
      const merged: Address = { ...previous, roles: [...new Set([...previous.roles, ...incoming.roles])],
        sources: [...previous.sources, ...incoming.sources], updatedAt: importedAt };
      roleChanges.set(previous.id, merged);
      existing.set(identity, merged);
    }
  }
  return {
    ...state, addresses: [...state.addresses, ...additions].map((address) => roleChanges.get(address.id) ?? address),
    seedVersions: file.seedVersion ? [...state.seedVersions, file.seedVersion] : state.seedVersions,
    seedKeys: [...seedKeys], report: file.report ?? state.report,
  };
}
