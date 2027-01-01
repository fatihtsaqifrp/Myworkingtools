import type { BillingKind } from './documents';
import { parseAsync, renderDocument, type Options } from 'docx-preview';
import { billingPacketGroupsByKind, billingPaperDimensions, billingSlots, type BillingPrintSettings } from './print-settings';

const sheetsClass = 'billing-print-sheets';
const documentClass = 'billing-document';

const sheetStyles = `
  .billing-print-sheet {
    position: relative;
    box-sizing: border-box;
    width: var(--sheet-width);
    height: var(--sheet-height);
    display: grid;
    grid-auto-rows: minmax(0, 1fr);
    background: white;
    color: black;
    overflow: hidden;
  }
  .billing-print-sheet[data-receipts] { grid-template-rows: repeat(2, minmax(0, 1fr)); row-gap: var(--receipt-gap); }
  .billing-print-sheet[data-cut-line]::after {
    content: "";
    position: absolute;
    inset: 50% var(--page-right) auto var(--page-left);
    border-top: 1px dashed #8b8b8b;
    pointer-events: none;
  }
  .billing-print-slot { padding: var(--page-top) var(--page-right) var(--page-bottom) var(--page-left); min-width: 0; min-height: 0; box-sizing: border-box; }
  .billing-print-slot > div { position: relative; width: 100%; height: 100%; }
  @media screen {
    .billing-print-sheet { zoom: var(--screen-zoom, 1); margin: 0 auto 12px; box-shadow: 0 1px 6px #0003; }
    .billing-print-sheet:last-child { margin-bottom: 0; }
  }
  @media print {
    html, body { margin: 0 !important; padding: 0 !important; }
    body { print-color-adjust: exact; -webkit-print-color-adjust: exact; }
    body > header { display: none !important; }
    .billing-print-sheet { break-inside: avoid; page-break-inside: avoid; }
    .billing-print-sheet + .billing-print-sheet { break-before: page; }
  }
`;

const documentStyles = `
  .billing-word-flow { box-sizing: border-box; width: 100%; }
  section.${documentClass} {
    width: 100% !important; min-height: 0 !important; padding: 0 !important;
    margin: 0 !important; overflow: visible !important;
  }
  section.${documentClass} > article { margin: 0 !important; }
  section.${documentClass} > header, section.${documentClass} > footer {
    margin: 0 !important; min-height: 0 !important;
  }
`;

type SectionReferences = { headerRefs?: { type: string; id: string }[]; footerRefs?: { type: string; id: string }[] };

function fillEvenOnlyReferences(body: { props: SectionReferences; children: { sectionProps?: SectionReferences }[] }) {
  for (const section of [...body.children.flatMap((child) => child.sectionProps ?? []), body.props]) {
    for (const refs of [section.headerRefs, section.footerRefs]) {
      if (refs?.length === 1 && refs[0].type === 'even') {
        // This print layout starts each invoice on its own logical first page.
        refs.push({ ...refs[0], type: 'default' });
      }
    }
  }
}

function fitTableIndents(flow: HTMLElement) {
  const view = flow.ownerDocument.defaultView;
  if (!view) return;
  for (const paragraph of flow.querySelectorAll<HTMLElement>('td > p, th > p')) {
    const width = paragraph.parentElement?.clientWidth ?? 0;
    if (!width || !paragraph.textContent?.trim() || paragraph.clientWidth >= width * .6) continue;
    const style = view.getComputedStyle(paragraph);
    const start = Math.max(0, parseFloat(style.marginInlineStart) || 0);
    const end = Math.max(0, parseFloat(style.marginInlineEnd) || 0);
    if (start + end < width * .4) continue;
    // Word's absolute indents can consume most of a table cell after fitting it to A4.
    const marginLimit = width * .04;
    paragraph.style.marginInlineStart = `${Math.min(start, marginLimit)}px`;
    paragraph.style.marginInlineEnd = `${Math.min(end, marginLimit)}px`;
    if (start >= width * .2 && end >= width * .2 && ['start', 'left'].includes(style.textAlign)) {
      paragraph.style.textAlign = 'center';
    }
  }
}

async function fitDocument(host: HTMLElement, bytes: ArrayBuffer, placement: BillingPrintSettings['placement'][BillingKind]) {
  const doc = host.ownerDocument;
  const shadow = host.attachShadow({ mode: 'open' });
  const flow = doc.createElement('div');
  flow.className = 'billing-word-flow';
  shadow.append(flow);
  const options: Partial<Options> = {
    ignoreWidth: true,
    ignoreHeight: true,
    // The upstream renderer makes every continuous section a separate page
    // when this option is true. With breakPages off, cached breaks are unused.
    ignoreLastRenderedPageBreak: false,
    breakPages: false,
    inWrapper: false,
    className: documentClass,
    useBase64URL: true,
    renderAltChunks: false,
    renderChanges: false,
    renderComments: false,
  };
  const template = await parseAsync(bytes, options);
  fillEvenOnlyReferences(template.documentPart.body);
  flow.append(...await renderDocument(template, options));
  flow.querySelectorAll('a').forEach((link) => link.removeAttribute('href'));
  const style = doc.createElement('style');
  style.textContent = documentStyles;
  flow.append(style);
  await Promise.all([
    doc.fonts.ready,
    ...Array.from(flow.querySelectorAll('img'), (image) => image.decode().catch(() => undefined)),
  ]);

  fitTableIndents(flow);
  const bounds = flow.getBoundingClientRect();
  const density = bounds.width / flow.offsetWidth || 1;
  let left = 0;
  let top = 0;
  let right = flow.scrollWidth;
  let bottom = flow.scrollHeight;
  for (const element of flow.querySelectorAll('table, p, header, footer, img, svg')) {
    if (!element.getClientRects().length) continue;
    const box = element.getBoundingClientRect();
    left = Math.min(left, (box.left - bounds.left) / density);
    top = Math.min(top, (box.top - bounds.top) / density);
    right = Math.max(right, (box.right - bounds.left) / density);
    bottom = Math.max(bottom, (box.bottom - bounds.top) / density);
  }
  const scale = Math.min(1, host.clientWidth / (right - left), host.clientHeight / (bottom - top)) * placement.scale / 100;
  const horizontal = { left: 0, center: .5, right: 1 }[placement.horizontal];
  const vertical = { top: 0, center: .5, bottom: 1 }[placement.vertical];
  const x = (host.clientWidth - (right - left) * scale) * horizontal - left * scale;
  const y = (host.clientHeight - (bottom - top) * scale) * vertical - top * scale;
  flow.style.transformOrigin = 'top left';
  flow.style.transform = `translate(${x}px, ${y}px) scale(${scale})`;
  host.dataset.scale = String(scale);
}

type PrintDocument = { index: number; kind: BillingKind };
type PrintSheet = { slots: 1 | 2; documents: PrintDocument[] };

function* sheetsForKind(kind: BillingKind, count: number, settings: BillingPrintSettings): Generator<PrintSheet> {
  const slots = billingSlots(settings, kind);
  for (let index = 0; index < count; index += slots) {
    const documents = [{ index, kind }];
    if (slots === 2 && index + 1 < count) documents.push({ index: index + 1, kind });
    yield { slots, documents };
  }
}

function* sheetsForPacket(count: number, settings: BillingPrintSettings): Generator<PrintSheet> {
  if (billingPacketGroupsByKind(settings)) {
    for (const kind of settings.kinds) yield* sheetsForKind(kind, count, settings);
  } else {
    for (let index = 0; index < count; index++) {
      for (const kind of settings.kinds) yield { slots: 1, documents: [{ index, kind }] };
    }
  }
}

export function billingPacketSheetCount(count: number, settings: BillingPrintSettings) {
  return settings.kinds.reduce((total, kind) => total + Math.ceil(
    count / (billingPacketGroupsByKind(settings) ? billingSlots(settings, kind) : 1),
  ), 0);
}

async function renderSheets(
  root: HTMLElement,
  settings: BillingPrintSettings,
  plan: Iterable<PrintSheet>,
  documentAt: (index: number, kind: BillingKind) => ArrayBuffer,
  progress?: (done: number) => void,
) {
  const doc = root.ownerDocument;
  const { width, height } = billingPaperDimensions(settings);
  const style = doc.createElement('style');
  style.textContent = `${sheetStyles}
@page { size: ${width}mm ${height}mm; margin: 0; }`;
  const sheets = doc.createElement('div');
  sheets.className = sheetsClass;
  sheets.style.setProperty('--sheet-width', `${width}mm`);
  sheets.style.setProperty('--sheet-height', `${height}mm`);
  sheets.style.setProperty('--receipt-gap', `${settings.receiptGap}mm`);
  for (const [side, margin] of Object.entries(settings.margins)) {
    sheets.style.setProperty(`--page-${side}`, `${margin}mm`);
  }
  root.replaceChildren(style, sheets);

  let done = 0;
  for (const { slots, documents } of plan) {
    const sheet = doc.createElement('div');
    sheet.className = 'billing-print-sheet';
    if (slots === 2) {
      sheet.dataset.receipts = '';
      if (settings.cutLine) sheet.dataset.cutLine = '';
    }
    sheets.append(sheet);
    for (const { index, kind } of documents) {
      const section = doc.createElement('div');
      section.className = 'billing-print-slot';
      const host = doc.createElement('div');
      section.append(host);
      sheet.append(section);
      await fitDocument(host, documentAt(index, kind), settings.placement[kind]);
    }
    progress?.(++done);
    if (progress) await new Promise<void>((resolve) => setTimeout(resolve, 0));
  }
}

export function renderBillingSheets(
  root: HTMLElement,
  kind: BillingKind,
  count: number,
  settings: BillingPrintSettings,
  documentAt: (index: number, kind: BillingKind) => ArrayBuffer,
  progress?: (done: number) => void,
) {
  return renderSheets(root, settings, sheetsForKind(kind, count, settings), documentAt, progress);
}

export function renderBillingPacket(
  root: HTMLElement,
  count: number,
  settings: BillingPrintSettings,
  documentAt: (index: number, kind: BillingKind) => ArrayBuffer,
  progress?: (done: number) => void,
) {
  return renderSheets(root, settings, sheetsForPacket(count, settings), documentAt, progress);
}

export function setupBillingPrintWindow(tab: Window, title: string, printLabel: string, backLabel: string, settings: BillingPrintSettings) {
  tab.document.title = title;
  const header = tab.document.createElement('header');
  header.style.cssText = 'position:sticky;top:0;z-index:100;padding:12px;background:#fff;border-bottom:1px solid #ddd;font:14px system-ui';
  const button = tab.document.createElement('button');
  button.textContent = printLabel;
  button.disabled = true;
  button.addEventListener('click', () => tab.print());
  const status = tab.document.createElement('span');
  status.setAttribute('role', 'status');
  status.style.marginInlineStart = '12px';
  const back = tab.document.createElement('button');
  back.textContent = backLabel;
  back.style.marginInlineStart = '8px';
  back.addEventListener('click', () => tab.close());
  header.append(button, back, status);
  const root = tab.document.createElement('main');
  tab.document.body.style.margin = '0';
  tab.document.body.style.background = '#f3f6fa';
  tab.document.body.replaceChildren(header, root);
  const { width } = billingPaperDimensions(settings);
  const resize = () => root.style.setProperty('--screen-zoom', String(Math.min(1, root.clientWidth / (width * 96 / 25.4 + 16))));
  resize();
  tab.addEventListener('resize', resize);
  return { root, button, status };
}
