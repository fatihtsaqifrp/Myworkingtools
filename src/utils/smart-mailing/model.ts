export const ADDRESS_FIELDS = [
  'companyName', 'alias', 'branch', 'businessUnit', 'department', 'pic', 'attention',
  'address', 'building', 'city', 'district', 'province', 'postalCode', 'country',
  'phone', 'email', 'notes', 'category', 'tags',
] as const;

export type AddressField = typeof ADDRESS_FIELDS[number];
export type Role = 'sender' | 'recipient';
export type Source = { file: string; sheet?: string; cells?: string; raw?: string; url?: string; searchedAt?: string };
export type Address = {
  id: string;
  fields: Partial<Record<AddressField, string>>;
  roles: Role[];
  favorite: boolean;
  verification: 'unverified' | 'review' | 'verified';
  sources: Source[];
  embeddedFields?: AddressField[];
  createdAt: string;
  updatedAt: string;
  lastUsedAt?: string;
};

export type Review = { reason: string; source: Source };
export type ImportReport = { found: number; processed: number; duplicates: number; review: Review[] };
export type AddressFile = {
  version: 1; seedVersion?: string; addresses: Address[]; report?: ImportReport;
  billingProfile?: BillingProfileImport;
};
export type BillingProfileImport = {
  code: string;
  issuerAddressId: string;
  collectorAddressId: string;
  outletCodes: string[];
  accountingCodes?: Record<string, string>;
  bank: string;
  signer: string;
  role: string;
};
export type Group = { id: string; name: string; addressIds: string[] };

export const FONTS = [
  'Arial', 'Helvetica', 'Times New Roman', 'Calibri', 'Cambria', 'Verdana', 'Tahoma',
  'Georgia', 'Roboto', 'Inter', 'Courier New', 'Noto Sans', 'Noto Serif',
] as const;
export type Typography = {
  family: string; size: number; weight: 400 | 700; italic: boolean; underline: boolean;
  color: string; lineHeight: number; letterSpacing: number; paragraphSpacing: number;
  align: 'left' | 'center' | 'right'; casing: 'original' | 'upper' | 'lower';
};
export type Binding = {
  id: string; text: string; prefix: string; suffix: string; fallback: string;
  visible: boolean; style: Partial<Typography>; preserveLines?: boolean;
};
export const ELEMENT_KINDS = ['recipient', 'sender', 'text', 'logo', 'line', 'rectangle', 'cut', 'number', 'date', 'field'] as const;
export type ElementKind = typeof ELEMENT_KINDS[number];
export type LabelElement = {
  id: string; kind: ElementKind; x: number; y: number; width: number; height: number;
  padding: [number, number, number, number]; margin: number; rotation: number;
  borderWidth: number; borderStyle: 'solid' | 'dashed' | 'dotted'; borderColor: string;
  radius: number; background: string; vertical: 'top' | 'middle' | 'bottom'; visible: boolean;
  locked: boolean; zIndex: number; style: Partial<Typography>; bindings: Binding[];
  assetId?: string;
};
export const MODES = ['paired', 'recipient', 'sender', 'independent', 'duplex', 'separate', 'grouped'] as const;
export type Mode = typeof MODES[number];
export type Template = {
  id: string; name: string; width: number; height: number; style: Typography; elements: LabelElement[];
  mode: Mode; overflow: 'wrap' | 'expand' | 'shrink' | 'manual'; minimumSize: number;
};
export type Paper = {
  size: string; width: number; height: number; landscape: boolean;
  margins: [number, number, number, number]; gapX: number; gapY: number;
  slotWidth: number; slotHeight: number; columns: number; rows: number;
  startColumn: number; startRow: number; offsetX: number; offsetY: number;
  order: 'rows' | 'columns'; cutMarks: boolean; borders: boolean;
  duplex: 'long' | 'short' | 'manual-long' | 'manual-short';
};
export type QueueItem = { id: string; recipientId: string; senderId?: string; copies?: number; senderCopies?: number };
export type Settings = {
  senderId: string; defaultSenderId: string; templateId: string; defaultTemplateId: string;
  paper: Paper; mode: Mode; copies: number; senderCopies: number;
  groupBy: 'companyName' | 'branch' | 'sender' | 'group';
};
export type Shipment = { recipient?: Address; sender?: Address; copies: number; senderCopies: number; group: string };
export type JobSnapshot = { template: Template; paper: Paper; mode: Mode; shipments: Shipment[]; date: string; english?: boolean };
export type Job = {
  id: string; snapshot: JobSnapshot; pages: number; createdAt?: string;
  status: 'generated' | 'print-requested' | 'printed';
};
export type Batch = { id: string; name: string; snapshot: JobSnapshot };
export type CostCenter = {
  code: string; issuerId: string; collectorId: string; termDays: number | null; bank?: string;
  profileCode?: string; signer?: string; role?: string; accountingCode?: string; outletName?: string;
};
export const costCenterKey = (value: string) =>
  value.normalize('NFKC').trim().replace(/\s+/g, ' ').toLocaleUpperCase('id');

export type AssetMetadata = { id: string; name: string; format: 'ttf' | 'otf' | 'png' | 'jpg' };
export type MailingState = {
  version: 1;
  addresses: Address[]; groups: Group[]; templates: Template[]; settings: Settings;
  costCenters?: Record<string, CostCenter>;
  paperPresets: { name: string; paper: Paper }[];
  printerPresets: { name: string; x: number; y: number }[];
  history: Job[]; batches: Batch[]; assets: AssetMetadata[];
  seedVersions: string[]; seedKeys: string[]; report?: ImportReport;
};

export const PAPER_SIZES: Record<string, [number, number]> = {
  A3: [297, 420], A4: [210, 297], A5: [148, 210], A6: [105, 148], B5: [176, 250],
  F4: [210, 330], Letter: [215.9, 279.4], Legal: [215.9, 355.6],
  DL: [110, 220], C4: [229, 324], C5: [162, 229], C6: [114, 162], '#10': [104.775, 241.3],
};

export const DEFAULT_PAPER: Paper = {
  size: 'A4', width: 210, height: 297, landscape: false, margins: [10, 10, 10, 10],
  gapX: 4, gapY: 4, slotWidth: 0, slotHeight: 0, columns: 0, rows: 0,
  startColumn: 1, startRow: 1, offsetX: 0, offsetY: 0, order: 'rows',
  cutMarks: false, borders: true, duplex: 'long',
};
export const DEFAULT_STYLE: Typography = {
  family: 'Arial', size: 10, weight: 400, italic: false, underline: false, color: '#000000',
  lineHeight: 1.15, letterSpacing: 0, paragraphSpacing: 1, align: 'left', casing: 'original',
};

export const id = () => crypto.randomUUID();
export const normalize = (value: string) => value.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
export const addressName = (address: Address) => [address.fields.companyName, address.fields.branch, address.fields.businessUnit, address.fields.department].filter(Boolean).join(' · ');
export const identityFields = ['companyName', 'branch', 'businessUnit', 'department', 'address', 'building', 'city', 'district', 'province', 'postalCode', 'country', 'attention', 'pic', 'phone', 'email'] as const;
export const addressKey = (address: Address) => JSON.stringify(identityFields.map((key) => {
  const value = address.fields[key] ?? '';
  return key === 'phone' ? value.replace(/[^\d+]/g, '') : key === 'email' ? value.trim().toLowerCase() : normalize(value);
}));
export function newAddress(role: Role): Address {
  const now = new Date().toISOString();
  return { id: id(), fields: {}, roles: [role], favorite: false, verification: 'unverified', sources: [], createdAt: now, updatedAt: now };
}

export function binding(text: string, fields: Partial<Binding> = {}): Binding {
  return { id: id(), text, prefix: '', suffix: '', fallback: '', visible: true, style: {}, preserveLines: true, ...fields };
}

export function element(kind: ElementKind, x = 0, y = 0, suggestedId: string = id()): LabelElement {
  const address = kind === 'recipient' || kind === 'sender';
  const fields: [AddressField, string?][] = [
    ['companyName'], ['branch'], ['businessUnit'], ['department'], ['building'], ['address'],
    ['city'], ['district'], ['province'], ['postalCode'], ['country'],
    ['attention', 'UP: '], ['pic', 'PIC: '], ['phone', 'Telp: '], ['email', 'Email: '],
  ];
  return {
    id: suggestedId, kind, x, y, width: address ? 92 : 42, height: address ? 56 : 12,
    padding: address ? [3, 3, 3, 3] : [1, 1, 1, 1], margin: 0, rotation: 0,
    borderWidth: address || kind === 'rectangle' ? 0.25 : 0,
    borderStyle: 'solid', borderColor: '#000000', background: address ? '#ffffff' : 'transparent',
    radius: 0, vertical: 'top', visible: true, locked: false, zIndex: 0, style: {},
    bindings: address ? [
      binding(kind === 'recipient' ? '{{recipient.heading}}' : '{{sender.heading}}', { id: 'heading', style: { size: 11, weight: 700 } }),
      ...fields.map(([key, prefix]) => binding(`{{${kind}.${key}}}`, { id: key, prefix: prefix ?? '', style: key === 'companyName' ? { size: 11, weight: 700 } : {} })),
    ] : [binding(kind === 'number' ? '{{number}}' : kind === 'date' ? '{{date}}' : kind === 'field' ? '{{recipient.companyName}}' : '', { id: 'content' })],
  };
}

export function presets(): Template[] {
  const make = (key: string, name: string, width: number, height: number, elements: LabelElement[], mode: Mode = 'paired'): Template =>
    ({ id: key, name, width, height, elements, mode, style: { ...DEFAULT_STYLE }, overflow: 'shrink', minimumSize: 7 });
  const recipient = (x = 0, y = 0) => element('recipient', x, y, 'recipient');
  const sender = (x = 0, y = 0) => element('sender', x, y, 'sender');
  return [
    make('banking', 'Banking Standard', 188, 56, [recipient(), sender(96)]),
    make('reverse', 'Banking Reverse', 188, 56, [sender(), recipient(96)]),
    make('vertical', 'Vertical Layout', 92, 116, [recipient(), sender(0, 60)]),
    make('separate', 'Separate Labels', 92, 56, [recipient(), sender()], 'separate'),
    make('envelope', 'Envelope Layout', 200, 90, [
      { ...recipient(96, 36), height: 54, borderWidth: 0 },
      { ...sender(0, 0), width: 85, height: 40, borderWidth: 0 },
    ]),
    make('duplex', 'Front & Back', 92, 56, [recipient(), sender()], 'duplex'),
    make('blank', 'Custom Blank Template', 188, 56, []),
  ];
}

export function verticalLogoTemplate(name = 'Atas Bawah + Logo'): Template {
  return {
    id: 'vertical-logo', name, width: 92, height: 130, mode: 'paired',
    style: { ...DEFAULT_STYLE }, overflow: 'shrink', minimumSize: 7,
    elements: [
      { ...element('logo', 63, 0, 'logo'), width: 29, height: 12, padding: [0, 0, 0, 0] },
      element('recipient', 0, 14, 'recipient'),
      element('sender', 0, 74, 'sender'),
    ],
  };
}

export function freshState(): MailingState {
  return {
    version: 1, addresses: [], groups: [], templates: presets(),
    settings: {
      senderId: '', defaultSenderId: '', templateId: 'banking', defaultTemplateId: 'banking',
      paper: { ...DEFAULT_PAPER }, mode: 'paired', copies: 1, senderCopies: 1, groupBy: 'companyName',
    },
    paperPresets: [], printerPresets: [], history: [], batches: [], assets: [],
    seedVersions: [], seedKeys: [],
  };
}
