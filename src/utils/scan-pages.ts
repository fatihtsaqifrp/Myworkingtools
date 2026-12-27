export async function scanPages(file: File, signal: AbortSignal) {
  const form = new FormData();
  if (!/\.pdf$/i.test(file.name) && file.type !== 'application/pdf') {
    form.append('file', file);
    return form;
  }

  const { pdfjsLib, renderPageToDataUrl } = await import('./pdfjs-config');
  const task = pdfjsLib.getDocument({ data: await file.arrayBuffer() });
  try {
    const pdf = await task.promise;
    if (pdf.numPages > 8) throw new Error('Unlimited-OCR di aplikasi ini menerima maksimal 8 halaman.');
    let total = 0;
    for (let i = 1; i <= pdf.numPages; i++) {
      signal.throwIfAborted();
      const page = await pdf.getPage(i);
      const { width, height } = page.getViewport({ scale: 1 });
      const scale = 2000 / Math.max(width, height);
      const { blob } = await renderPageToDataUrl(pdf, i, scale, 0.86, 'blob');
      total += blob.size;
      if (total > 4 * 1024 * 1024) throw new Error('Gambar halaman melebihi 4 MB. Pisahkan PDF lalu coba lagi.');
      form.append('file', blob, `page-${i}.jpg`);
    }
    return form;
  } finally {
    await task.destroy();
  }
}
