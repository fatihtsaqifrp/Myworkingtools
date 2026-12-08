export type InvoiceItem = { id: string; name: string; quantity: number; unitPrice: number; discountPercent: number };
export type InvoiceDraft = { version: 1; mode: 'invoice' | 'receipt'; invoiceNumber: string; date: string; seller: string; sellerAddress: string; sellerTaxId: string; buyer: string; buyerAddress: string; items: InvoiceItem[]; taxPercent: number; notes: string; logo: string | null; signature: string | null };
export function calculateInvoice(items: InvoiceItem[], taxPercent: number): { lines: Array<InvoiceItem & { gross: number; discount: number; net: number }>; subtotal: number; discountTotal: number; taxable: number; taxPercent: number; tax: number; total: number };
export function validateInvoiceDraft(value: unknown): value is InvoiceDraft;
export function parseInvoiceDraft(raw: string | null): InvoiceDraft | null;
export function createInvoicePdf(draft: InvoiceDraft): Promise<Uint8Array>;
