import type { Address, AddressField, Binding, JobSnapshot, LabelElement, Mode, Paper, Shipment } from './model.ts';

export const MM_TO_PT = 72 / 25.4;
const EPSILON = 0.00001;
type Face = 'front' | 'back' | 'single';
type Item = { shipment: Shipment; sequence: number; elements: LabelElement[] };
export type PositionedElement = { element: LabelElement; x: number; y: number; item: Item; slotY: number; slotHeight: number };
type Mark = { x: number; y: number; width: number; height: number };
export type LayoutPage = { width: number; height: number; face: Face; group: string; elements: PositionedElement[]; marks: Mark[] };
export type Layout = { pages: LayoutPage[]; letters: number; boxes: number; sheets: number; warnings: string[]; errors: string[] };

export const dimensions = (paper: Paper) => paper.landscape ? [paper.height, paper.width] : [paper.width, paper.height];

export function elementBounds(element: LabelElement) {
  const angle = element.rotation * Math.PI / 180;
  const halfWidth = element.width / 2;
  const halfHeight = element.height / 2;
  const w = Math.abs(Math.cos(angle)) * halfWidth + Math.abs(Math.sin(angle)) * halfHeight + element.margin + element.borderWidth / 2;
  const h = Math.abs(Math.sin(angle)) * halfWidth + Math.abs(Math.cos(angle)) * halfHeight + element.margin + element.borderWidth / 2;
  return { left: element.x + halfWidth - w, right: element.x + halfWidth + w, top: element.y + halfHeight - h, bottom: element.y + halfHeight + h };
}

export function bindLine(binding: Binding, snapshot: JobSnapshot, item: Item, english = false) {
  if (!binding.visible) return '';
  let missing = false;
  const text = binding.text.replace(/\{\{\s*([\w.]+)\s*\}\}/g, (_, token: string) => {
    if (token === 'number') return String(item.sequence);
    if (token === 'date') return snapshot.date.slice(0, 10);
    const [role, field] = token.split('.');
    const address: Address | undefined = role === 'recipient' ? item.shipment.recipient : role === 'sender' ? item.shipment.sender : undefined;
    if (field === 'heading' && (role === 'recipient' || role === 'sender')) {
      return role === 'recipient' ? (english ? 'To' : 'Kepada Yth.') : (english ? 'From' : 'Dari');
    }
    const value = address && Object.hasOwn(address.fields, field) && !address.embeddedFields?.includes(field as AddressField) ? address.fields[field as AddressField] : '';
    if (!value?.trim() && !binding.fallback.trim()) missing = true;
    return value?.trim() ? value : binding.fallback;
  });
  if (missing || !text.trim()) return '';
  return (binding.prefix ?? '') + (binding.preserveLines === false ? text.replace(/\s+/g, ' ') : text) + (binding.suffix ?? '');
}

function passes(mode: Mode, items: Item[], senderElements: LabelElement[], recipientElements: LabelElement[], shared: LabelElement[]) {
  if (mode !== 'duplex' && mode !== 'separate') return [items, []];
  return [recipientElements, senderElements].map((elements) => items.map((item) => ({
    ...item, elements: [...elements, ...shared],
  })));
}

export function buildLayout(snapshot: JobSnapshot): Layout {
  const { template, paper, mode } = snapshot;
  const [width, height] = dimensions(paper);
  const [top, right, bottom, left] = paper.margins;
  const duplex = mode === 'duplex';
  const slotWidth = paper.slotWidth || template.width;
  const slotHeight = paper.slotHeight || template.height;
  const printableWidth = width - left - right;
  const printableHeight = height - top - bottom;
  const errors = new Set<string>();
  const warnings = new Set<string>();
  const result: Layout = { pages: [], letters: 0, boxes: 0, sheets: 0, warnings: [], errors: [] };
  const finish = () => ({ ...result, warnings: [...warnings], errors: [...errors] });
  const maxColumns = Math.floor((printableWidth + paper.gapX + EPSILON) / (slotWidth + paper.gapX));
  const maxRows = Math.floor((printableHeight + paper.gapY + EPSILON) / (slotHeight + paper.gapY));
  const columns = paper.columns || maxColumns;
  const rows = paper.rows || maxRows;
  if (columns < 1 || rows < 1 || columns > maxColumns || rows > maxRows) {
    errors.add('grid-does-not-fit');
    return finish();
  }
  if (paper.startColumn > columns || paper.startRow > rows) {
    errors.add('invalid-start');
    return finish();
  }
  const elements = template.elements.filter((element) => element.visible && (element.kind !== 'logo' || element.assetId)).sort((a, b) => a.zIndex - b.zIndex);
  const recipient = elements.filter((element) => element.kind === 'recipient');
  const sender = elements.filter((element) => element.kind === 'sender');
  const shared = elements.filter((element) => element.kind !== 'recipient' && element.kind !== 'sender');
  const needRecipient = mode !== 'sender';
  const needSender = mode !== 'recipient';
  if ((needRecipient && !recipient.length) || (needSender && !sender.length)) errors.add('missing-label');
  const jobs = new Map<string, Item[]>();
  let sequence = 0;
  for (const shipment of snapshot.shipments) {
    const recipientCopies = needRecipient ? shipment.copies : 0;
    const senderCopies = needSender ? (mode === 'independent' || mode === 'sender' ? shipment.senderCopies : shipment.copies) : 0;
    const count = Math.max(recipientCopies, senderCopies);
    if (!count) continue;
    if ((recipientCopies && !shipment.recipient) || (senderCopies && !shipment.sender)) errors.add('missing-address');
    result.letters += count;
    if (result.letters > 5000) { errors.add('batch-limit'); return finish(); }
    const group = mode === 'grouped' ? shipment.group : '';
    if (!jobs.has(group)) jobs.set(group, []);
    for (let copy = 0; copy < count; copy++) {
      const itemElements = [...shared];
      if (copy < recipientCopies && shipment.recipient) itemElements.push(...recipient);
      if (copy < senderCopies && shipment.sender) itemElements.push(...sender);
      jobs.get(group)!.push({ shipment, sequence: ++sequence, elements: itemElements });
    }
  }
  if (!sequence || errors.size) return finish();
  const capacity = columns * rows;
  const start = paper.order === 'rows' ? (paper.startRow - 1) * columns + paper.startColumn - 1
    : (paper.startColumn - 1) * rows + paper.startRow - 1;
  let initiallyUsed = start;
  const mirrorX = paper.duplex.endsWith('long') === (height >= width);
  const render = (items: Item[], from: number, face: Face, group: string) => {
    const page: LayoutPage = { width, height, face, group, elements: [], marks: [] };
    for (const [index, item] of items.entries()) {
      const position = index + from;
      const column = paper.order === 'rows' ? position % columns : Math.floor(position / rows);
      const row = paper.order === 'rows' ? Math.floor(position / columns) : position % rows;
      let x = left + column * (slotWidth + paper.gapX);
      let y = top + row * (slotHeight + paper.gapY);
      if (face === 'back') {
        if (mirrorX) x = width - x - slotWidth;
        else y = height - y - slotHeight;
      }
      x += paper.offsetX;
      y += paper.offsetY;
      if (paper.cutMarks) page.marks.push({ x, y, width: slotWidth, height: slotHeight });
      const used: ReturnType<typeof elementBounds>[] = [];
      for (const element of [...item.elements].sort((a, b) => a.zIndex - b.zIndex)) {
        const bounds = elementBounds(element);
        // Adjacent borders can run half a stroke past a slot edge.
        const tolerance = element.borderWidth / 2 + EPSILON;
        if (bounds.left < -tolerance || bounds.top < -tolerance || bounds.right > slotWidth + tolerance || bounds.bottom > slotHeight + tolerance) errors.add('outside-slot');
        if (x + bounds.left < left - tolerance || x + bounds.right > width - right + tolerance
          || y + bounds.top < top - tolerance || y + bounds.bottom > height - bottom + tolerance) errors.add('outside-paper');
        if (used.some((other) => bounds.left < other.right - tolerance && bounds.right > other.left + tolerance
          && bounds.top < other.bottom - tolerance && bounds.bottom > other.top + tolerance)) warnings.add('overlap');
        used.push(bounds);
        page.elements.push({ element, x: x + element.x, y: y + element.y, item, slotY: y, slotHeight });
        if (element.kind === 'sender' || element.kind === 'recipient') result.boxes++;
      }
    }
    return page;
  };
  for (const [group, items] of jobs) {
    const [first, second] = passes(mode, items, sender, recipient, shared);
    let pointer = 0;
    while (pointer < first.length) {
      const used = initiallyUsed;
      const end = pointer + capacity - used;
      result.pages.push(render(first.slice(pointer, end), used, duplex ? 'front' : 'single', group));
      if (duplex) result.pages.push(render(second.slice(pointer, end), used, 'back', group));
      result.sheets++;
      pointer = end;
      initiallyUsed = 0;
    }
    if (mode === 'separate') {
      for (let index = 0; index < second.length; index += capacity) {
        result.pages.push(render(second.slice(index, index + capacity), 0, 'single', group));
        result.sheets++;
      }
    }
  }
  return finish();
}
