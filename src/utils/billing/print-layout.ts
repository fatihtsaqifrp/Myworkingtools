import type { BillingKind } from './documents';
import { parseAsync, renderDocument, type Options } from 'docx-preview';

export const billingPrintLimit = 500;
const sheetsClass = 'billing-print-sheets';
const documentClass = 'billing-document';

const sheetStyles = `
  .billing-print-sheet {
    position: relative;
    box-sizing: border-box;
    width: 210mm;
    height: 297mm;
    display: grid;
    grid-auto-rows: minmax(0, 1fr);
    background: white;
    color: black;
    overflow: hidden;
  }
  .billing-print-sheet[data-receipts] { grid-template-rows: repeat(2, minmax(0, 1fr)); }
  .billing-print-sheet[data-receipts]::after {
    content: "";
    position: absolute;
    inset: 50% 8mm auto;
    border-top: 1px dashed #8b8b8b;
    pointer-events: none;
  }
  .billing-print-slot { padding: 7mm 8mm; min-width: 0; min-height: 0; box-sizing: border-box; }
  .billing-print-slot > div { position: relative; width: 100%; height: 100%; }
  @media screen {
    .billing-print-sheet { margin: 0 auto 12px; box-shadow: 0 1px 6px #0003; }
    .billing-print-sheet:last-child { margin-bottom: 0; }
  }
  @media print {
    @page { size: A4 portrait; margin: 0; }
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

async function fitDocument(host: HTMLElement, bytes: ArrayBuffer) {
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
  const scale = Math.min(1, host.clientWidth / (right - left), host.clientHeight / (bottom - top));
  const x = (host.clientWidth - (right - left) * scale) / 2 - left * scale;
  flow.style.transformOrigin = 'top left';
  flow.style.transform = `translate(${x}px, ${-top * scale}px) scale(${scale})`;
  host.dataset.scale = String(scale);
}

async function renderSheets(
  root: HTMLElement | ShadowRoot,
  slotsPerSheet: number,
  count: number,
  documentAt: (index: number) => ArrayBuffer,
  progress?: (done: number) => void,
) {
  const doc = root.ownerDocument;
  const style = doc.createElement('style');
  style.textContent = sheetStyles;
  const sheets = doc.createElement('div');
  sheets.className = sheetsClass;
  root.replaceChildren(style, sheets);

  for (let index = 0; index < count; index += slotsPerSheet) {
    const sheet = doc.createElement('div');
    sheet.className = 'billing-print-sheet';
    if (slotsPerSheet === 2) sheet.dataset.receipts = '';
    sheets.append(sheet);
    const end = Math.min(index + slotsPerSheet, count);
    for (let slot = index; slot < end; slot++) {
      const section = doc.createElement('div');
      section.className = 'billing-print-slot';
      const host = doc.createElement('div');
      section.append(host);
      sheet.append(section);
      await fitDocument(host, documentAt(slot));
    }
    progress?.(end);
    if (progress) await new Promise<void>((resolve) => setTimeout(resolve, 0));
  }
}

export function renderBillingSheets(
  root: HTMLElement | ShadowRoot,
  kind: BillingKind,
  count: number,
  documentAt: (index: number) => ArrayBuffer,
  progress?: (done: number) => void,
) {
  return renderSheets(root, kind === 'kwitansi' ? 2 : 1, count, documentAt, progress);
}

const packetOrder = ['tanda-terima', 'kwitansi', 'billing'] as const satisfies readonly BillingKind[];

export function renderBillingPacket(
  root: HTMLElement,
  count: number,
  documentAt: (index: number, kind: BillingKind) => ArrayBuffer,
  progress: (done: number) => void,
) {
  return renderSheets(root, 1, count * packetOrder.length, (index) =>
    documentAt(Math.floor(index / packetOrder.length), packetOrder[index % packetOrder.length]), (done) => {
    if (done % packetOrder.length === 0) progress(done / packetOrder.length);
  });
}

export function setupBillingPrintWindow(tab: Window, title: string, printLabel: string) {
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
  header.append(button, status);
  const root = tab.document.createElement('main');
  tab.document.body.style.margin = '0';
  tab.document.body.style.background = '#f3f6fa';
  tab.document.body.replaceChildren(header, root);
  return { root, button, status };
}
