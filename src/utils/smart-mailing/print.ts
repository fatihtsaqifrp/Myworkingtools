import { PDFDocument, PrintScaling, Duplex } from 'pdf-lib';
import type { JobSnapshot } from './model.ts';

export function parsePages(input: string, total: number) {
  if (!input.trim()) return Array.from({ length: total }, (_, index) => index + 1);
  const pages = new Set<number>();
  for (const token of input.trim().split(/\s*,\s*/)) {
    const match = /^(\d+)(?:\s*-\s*(\d+))?$/.exec(token);
    if (!match) throw new Error('invalid-page-selection');
    const first = Number(match[1]), last = Number(match[2] ?? match[1]);
    if (first < 1 || last < first || last > total) throw new Error('invalid-page-selection');
    for (let page = first; page <= last; page++) pages.add(page);
  }
  return [...pages].sort((a, b) => a - b);
}

export async function printPdf(tab: Window, bytes: Uint8Array, pages: number[], duplex?: JobSnapshot['paper']['duplex']) {
  try {
    const source = await PDFDocument.load(bytes);
    const pdf = await PDFDocument.create();
    pdf.setTitle('Smart Mailing');
    const preferences = pdf.catalog.getOrCreateViewerPreferences();
    preferences.setPrintScaling(PrintScaling.None);
    if (duplex === 'long' || duplex === 'short') preferences.setDuplex(duplex === 'long' ? Duplex.DuplexFlipLongEdge : Duplex.DuplexFlipShortEdge);
    for (const page of await pdf.copyPages(source, pages.map((number) => number - 1))) pdf.addPage(page);
    pdf.addJavaScript('OpenPrintDialog', 'this.print({bUI:true,bSilent:false,bShrinkToFit:false});');
    const copy = await pdf.save();
    const url = URL.createObjectURL(new Blob([copy.buffer as ArrayBuffer], { type: 'application/pdf' }));
    tab.location.replace(url);
    const cleanup = window.setInterval(() => {
      if (tab.closed) { window.clearInterval(cleanup); URL.revokeObjectURL(url); }
    }, 1500);
    window.addEventListener('pagehide', () => { window.clearInterval(cleanup); URL.revokeObjectURL(url); }, { once: true });
  } catch (error) {
    tab.close();
    throw error;
  }
}
