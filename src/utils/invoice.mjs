const MAX_ITEMS = 100;
const MAX_FIELD = 500;
export function calculateInvoice(items, taxPercent) {
  if (!Array.isArray(items) || items.length < 1 || items.length > MAX_ITEMS) throw new RangeError('Invoice memerlukan 1 sampai 100 item.');
  if (!Number.isFinite(taxPercent) || taxPercent < 0 || taxPercent > 100) throw new RangeError('Persentase pajak harus antara 0 dan 100.');
  const lines = items.map((item) => {
    const quantity = Number(item.quantity); const unitPrice = Number(item.unitPrice); const discountPercent = Number(item.discountPercent);
    if (!item.name?.trim() || item.name.length > MAX_FIELD || !Number.isFinite(quantity) || quantity <= 0 || quantity > 1_000_000 || !Number.isInteger(unitPrice) || unitPrice < 0 || unitPrice > 1_000_000_000_000 || !Number.isFinite(discountPercent) || discountPercent < 0 || discountPercent > 100) throw new RangeError('Periksa nama, jumlah, harga, atau diskon item.');
    const gross = Math.round(quantity * unitPrice); const discount = Math.round(gross * discountPercent / 100);
    return { name: item.name.trim(), quantity, unitPrice, gross, discount, net: gross - discount };
  });
  const subtotal = lines.reduce((sum, line) => sum + line.gross, 0);
  const discountTotal = lines.reduce((sum, line) => sum + line.discount, 0);
  const taxable = subtotal - discountTotal;
  const tax = Math.round(taxable * taxPercent / 100);
  return { lines, subtotal, discountTotal, taxable, taxPercent, tax, total: taxable + tax };
}
export function validateInvoiceDraft(value) {
  if (!value || value.version !== 1 || !['invoice', 'receipt'].includes(value.mode) || typeof value.invoiceNumber !== 'string' || value.invoiceNumber.length > 80 || typeof value.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value.date)) return false;
  for (const key of ['seller', 'sellerAddress', 'sellerTaxId', 'buyer', 'buyerAddress', 'notes']) if (typeof value[key] !== 'string' || value[key].length > MAX_FIELD) return false;
  if (typeof value.taxPercent !== 'number' || !Number.isFinite(value.taxPercent) || value.taxPercent < 0 || value.taxPercent > 100 || !Array.isArray(value.items) || value.items.length > MAX_ITEMS) return false;
  for (const item of value.items) if (!item || typeof item.id !== 'string' || typeof item.name !== 'string' || item.name.length > MAX_FIELD || !Number.isFinite(item.quantity) || !Number.isInteger(item.unitPrice) || !Number.isFinite(item.discountPercent)) return false;
  for (const image of [value.logo, value.signature]) if (image !== null && image !== undefined && (typeof image !== 'string' || image.length > 700_000 || !/^data:image\/(png|jpeg);base64,[A-Za-z0-9+/]+=*$/.test(image))) return false;
  return true;
}
export function parseInvoiceDraft(raw) { try { const value = JSON.parse(raw ?? 'null'); return validateInvoiceDraft(value) ? value : null; } catch { return null; } }

const ascii = (text) => String(text ?? '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^\x20-\x7E]/g, '?');
const wrap = (font, text, maxWidth, size) => {
  const words = ascii(text).split(/\s+/); const lines = []; let line = '';
  for (const word of words) { const candidate = line ? `${line} ${word}` : word; if (font.widthOfTextAtSize(candidate, size) > maxWidth && line) { lines.push(line); line = word; } else line = candidate; }
  if (line) lines.push(line); return lines;
};
function imageBytes(dataUrl) { const [meta, encoded] = dataUrl.split(','); return { mime: meta.includes('image/png') ? 'png' : 'jpg', bytes: Uint8Array.from(atob(encoded), (char) => char.charCodeAt(0)) }; }
export async function createInvoicePdf(draft) {
  if (!validateInvoiceDraft(draft)) throw new Error('Draft invoice tidak valid.');
  const totals = calculateInvoice(draft.items, draft.taxPercent);
  const { PDFDocument, StandardFonts, rgb } = await import('pdf-lib');
  const pdf = await PDFDocument.create(); const regular = await pdf.embedFont(StandardFonts.Helvetica); const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const pageSize = [595.28, 841.89]; const margin = 48; let page = pdf.addPage(pageSize); let y = pageSize[1] - margin;
  const draw = (text, x = margin, size = 10, font = regular, color = rgb(0.12, 0.16, 0.22)) => { page.drawText(ascii(text), { x, y, size, font, color }); };
  const ensure = (height = 22) => { if (y < margin + height) { page = pdf.addPage(pageSize); y = pageSize[1] - margin; } };
  const writeWrapped = (text, x = margin, width = pageSize[0] - margin * 2, size = 10, font = regular) => { for (const line of wrap(font, text, width, size)) { ensure(size + 5); draw(line, x, size, font); y -= size + 4; } };
  if (draft.logo) { try { const image = imageBytes(draft.logo); const embedded = image.mime === 'png' ? await pdf.embedPng(image.bytes) : await pdf.embedJpg(image.bytes); const scaled = embedded.scale(Math.min(1, 100 / embedded.width, 55 / embedded.height)); page.drawImage(embedded, { x: margin, y: y - scaled.height + 6, width: scaled.width, height: scaled.height }); } catch { /* invalid optional image is ignored after schema checks */ } }
  draw(draft.mode === 'receipt' ? 'KWITANSI / RECEIPT' : 'INVOICE', margin, 20, bold, rgb(0.08, 0.24, 0.5));
  y -= 28; draw(`${draft.invoiceNumber}     Date: ${draft.date}`, margin, 10, regular); y -= 22;
  writeWrapped(`Seller: ${draft.seller || '-'}`); if (draft.sellerAddress) writeWrapped(`Address: ${draft.sellerAddress}`); if (draft.sellerTaxId) writeWrapped(`Tax ID: ${draft.sellerTaxId}`);
  y -= 5; writeWrapped(`Bill to: ${draft.buyer || '-'}`); if (draft.buyerAddress) writeWrapped(`Address: ${draft.buyerAddress}`); y -= 12;
  draw('Item', margin, 9, bold); draw('Qty', 345, 9, bold); draw('Unit price', 395, 9, bold); draw('Discount', 470, 9, bold); y -= 14; page.drawLine({ start: { x: margin, y }, end: { x: pageSize[0] - margin, y }, thickness: 0.7, color: rgb(0.7, 0.74, 0.8) }); y -= 17;
  for (const line of totals.lines) {
    ensure(34); const itemLines = wrap(regular, line.name, 210, 9); draw(itemLines[0] ?? '', margin, 9); if (itemLines[1]) { y -= 12; draw(itemLines[1], margin, 8); }
    draw(String(line.quantity), 345, 9); draw(line.unitPrice.toLocaleString('en-US'), 395, 9); draw(line.discount ? `${line.discount.toLocaleString('en-US')}` : '-', 470, 9); y -= 20;
  }
  y -= 4; page.drawLine({ start: { x: 300, y }, end: { x: pageSize[0] - margin, y }, thickness: 0.7, color: rgb(0.7, 0.74, 0.8) }); y -= 18;
  const totalRow = (label, amount, strong = false) => { ensure(20); draw(label, 330, 10, strong ? bold : regular); const amountText = `Rp ${amount.toLocaleString('en-US')}`; draw(amountText, pageSize[0] - margin - regular.widthOfTextAtSize(amountText, 10), 10, strong ? bold : regular); y -= 17; };
  totalRow('Subtotal', totals.subtotal); totalRow('Discount', totals.discountTotal); totalRow(`Tax (${draft.taxPercent}%)`, totals.tax); totalRow('TOTAL', totals.total, true); y -= 5;
  if (draft.notes) { writeWrapped(`Notes: ${draft.notes}`); }
  if (draft.mode === 'receipt') {
    ensure(100); y -= 8; page.drawRectangle({ x: margin, y: y - 55, width: 175, height: 55, borderWidth: 1, borderColor: rgb(0.5, 0.5, 0.5) }); draw('Tempel meterai fisik di sini', margin + 8, 8); y -= 75;
  }
  if (draft.signature) { try { const image = imageBytes(draft.signature); const embedded = image.mime === 'png' ? await pdf.embedPng(image.bytes) : await pdf.embedJpg(image.bytes); const scaled = embedded.scale(Math.min(1, 120 / embedded.width, 45 / embedded.height)); ensure(scaled.height + 35); page.drawImage(embedded, { x: pageSize[0] - margin - scaled.width, y: y - scaled.height, width: scaled.width, height: scaled.height }); y -= scaled.height + 3; } catch { /* ignore invalid optional image */ } }
  ensure(20); draw('Generated locally. Review all details and tax settings before sending.', margin, 8, regular, rgb(0.45, 0.48, 0.53));
  return await pdf.save();
}
