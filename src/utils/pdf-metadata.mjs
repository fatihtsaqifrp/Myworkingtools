import { PDFDocument, PDFName } from 'pdf-lib';

export async function readPdfMetadata(bytes) {
  const pdf = await PDFDocument.load(bytes.slice(0), { ignoreEncryption: false, updateMetadata: false });
  const date = (value) => value instanceof Date && Number.isFinite(value.getTime()) ? value.toISOString() : '';
  return {
    title: pdf.getTitle() ?? '',
    author: pdf.getAuthor() ?? '',
    subject: pdf.getSubject() ?? '',
    keywords: pdf.getKeywords() ?? '',
    creator: pdf.getCreator() ?? '',
    producer: pdf.getProducer() ?? '',
    creationDate: date(pdf.getCreationDate()),
    modificationDate: date(pdf.getModificationDate()),
    xmp: pdf.catalog.has(PDFName.of('Metadata')),
  };
}

export async function sanitizePdfMetadata(bytes) {
  const pdf = await PDFDocument.load(bytes.slice(0), { ignoreEncryption: false, updateMetadata: false });
  pdf.catalog.delete(PDFName.of('Metadata'));
  pdf.setTitle('');
  pdf.setAuthor('');
  pdf.setSubject('');
  pdf.setKeywords([]);
  pdf.setCreator('');
  pdf.setProducer('');
  const infoRef = pdf.context.trailerInfo.Info;
  if (infoRef) {
    const info = pdf.context.lookup(infoRef);
    for (const key of ['Title', 'Author', 'Subject', 'Keywords', 'Creator', 'Producer', 'CreationDate', 'ModDate']) {
      info.delete(PDFName.of(key));
    }
  }
  const output = await pdf.save({ useObjectStreams: false });
  return output;
}
