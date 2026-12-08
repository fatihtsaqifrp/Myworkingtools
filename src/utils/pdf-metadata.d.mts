export interface PdfMetadata {
  title: string;
  author: string;
  subject: string;
  keywords: string;
  creator: string;
  producer: string;
  creationDate: string;
  modificationDate: string;
  xmp: boolean;
}
export function readPdfMetadata(bytes: Uint8Array | ArrayBuffer): Promise<PdfMetadata>;
export function sanitizePdfMetadata(bytes: Uint8Array | ArrayBuffer): Promise<Uint8Array>;
