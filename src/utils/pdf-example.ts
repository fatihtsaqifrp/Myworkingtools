import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';

export async function createPdfExampleFile(fileName: string, pageLabels: string[]) {
  const document = await PDFDocument.create();
  const font = await document.embedFont(StandardFonts.Helvetica);
  for (const [index, label] of pageLabels.entries()) {
    const page = document.addPage();
    page.drawText(label, { x: 48, y: 720, size: 18, font, color: rgb(0.1, 0.2, 0.35) });
    page.drawText(`Halaman ${index + 1}`, { x: 48, y: 690, size: 12, font, color: rgb(0.3, 0.3, 0.3) });
  }
  const savedBytes = await document.save();
  const fileBytes = new Uint8Array(savedBytes.length);
  fileBytes.set(savedBytes);
  return new File([fileBytes.buffer], fileName, { type: 'application/pdf' });
}
