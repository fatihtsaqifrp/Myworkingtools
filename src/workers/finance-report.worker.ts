import { PDFDocument, rgb, StandardFonts, type PDFPage } from 'pdf-lib';

type Account = { name: string; balance: number; liability: boolean };
type Holding = { label: string; quantity: number; value: number; unit: string };
type Entry = { date: string; description: string; category: string; account: string; amount: number; kind: string };
type Receipt = { date: string; description: string; name: string; type: string; data: string };
type ReportData = { title: string; subtitle: string; profileName: string; periodLabel: string; metrics: Array<{ label: string; value: number }>; trend: Array<{ label: string; income: number; expense: number }>; categories: Array<{ name: string; value: number }>; accounts: Account[]; holdings: Holding[]; entries: Entry[]; receipts: Receipt[] };
type Request = { data: ReportData };
type WorkerScope = { onmessage: ((event: MessageEvent<Request>) => void) | null; postMessage: (message: unknown, transfer?: Transferable[]) => void };
const worker = self as unknown as WorkerScope;
const money = (value: number) => `Rp ${Math.round(Number.isFinite(value) ? value : 0).toLocaleString('id-ID')}`;

worker.onmessage = async ({ data }: MessageEvent<Request>) => {
  try {
    const report = data.data;
    worker.postMessage({ progress: 'Membuka template laporan…' });
    const pdf = await PDFDocument.create();
    const font = await pdf.embedFont(StandardFonts.Helvetica); const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
    const W = 595; const H = 842; const margin = 38;
    const navy = rgb(0.055, 0.09, 0.16); const blue = rgb(0.16, 0.36, 0.82); const pale = rgb(0.92, 0.95, 1); const muted = rgb(0.43, 0.48, 0.56); const line = rgb(0.88, 0.90, 0.93); const rose = rgb(0.86, 0.23, 0.34); const green = rgb(0.08, 0.55, 0.38); const white = rgb(1, 1, 1);
    const clean = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\x20-\x7E]/g, '?');
    const drawText = (page: PDFPage, value: string, x: number, y: number, size = 8, strong = false, color = navy, maxWidth = W - margin * 2) => {
      const selected = strong ? bold : font; const safe = clean(value);
      if (selected.widthOfTextAtSize(safe, size) > maxWidth) {
        let low = 0; let high = safe.length;
        while (low < high) {
          const middle = Math.ceil((low + high) / 2);
          if (selected.widthOfTextAtSize(`${safe.slice(0, middle)}...`, size) <= maxWidth) low = middle;
          else high = middle - 1;
        }
        page.drawText(`${safe.slice(0, low)}...`, { x, y, size, font: selected, color });
        return;
      }
      page.drawText(safe, { x, y, size, font: selected, color });
    };
    const header = (page: PDFPage, title = report.title) => {
      page.drawRectangle({ x: 0, y: 0, width: W, height: H, color: white });
      page.drawRectangle({ x: 0, y: H - 72, width: W, height: 72, color: navy });
      drawText(page, title, margin, H - 38, 16, true, white);
      drawText(page, report.subtitle, margin, H - 57, 8, false, rgb(0.78, 0.84, 0.94));
    };
    const cover = pdf.addPage([W, H]);
    worker.postMessage({ progress: 'Menyusun ringkasan laporan…' });
    cover.drawRectangle({ x: 0, y: 0, width: W, height: H, color: rgb(0.975, 0.98, 0.99) });
    cover.drawRectangle({ x: 0, y: 714, width: W, height: 128, color: navy });
    drawText(cover, report.title, margin, 790, 10, true, rgb(0.64, 0.76, 1));
    drawText(cover, report.profileName, margin, 760, 22, true, white);
    drawText(cover, report.subtitle, margin, 737, 9, false, rgb(0.84, 0.88, 0.95));
    report.metrics.forEach((metric, index) => {
      const x = margin + (index % 2) * 265; const y = 640 - Math.floor(index / 2) * 64;
      cover.drawRectangle({ x, y, width: 255, height: 54, color: white, borderColor: line, borderWidth: 0.8 });
      cover.drawRectangle({ x, y, width: 4, height: 54, color: index === 1 ? rose : blue });
      drawText(cover, metric.label, x + 12, y + 35, 7, true, muted, 230);
      drawText(cover, money(metric.value), x + 12, y + 13, 13, true, navy, 230);
    });
    cover.drawRectangle({ x: margin, y: 300, width: W - 2 * margin, height: 160, color: white, borderColor: line, borderWidth: 0.8 });
    drawText(cover, 'TREN PEMASUKAN DAN PENGELUARAN', margin + 14, 439, 9, true);
    const maxTrend = Math.max(1, ...report.trend.flatMap((item) => [item.income, item.expense]));
    const trendGroupWidth = report.trend.length ? (W - margin * 2 - 34) / report.trend.length : 0;
    report.trend.forEach((item, index) => {
      const barW = Math.max(2, Math.min(12, trendGroupWidth * 0.28)); const x = margin + 17 + index * trendGroupWidth + trendGroupWidth * 0.18;
      cover.drawRectangle({ x, y: 332, width: barW, height: Math.max(1, item.income / maxTrend * 78), color: blue });
      cover.drawRectangle({ x: x + barW + 2, y: 332, width: barW, height: Math.max(1, item.expense / maxTrend * 78), color: rose });
      if (report.trend.length <= 8 || index % Math.ceil(report.trend.length / 8) === 0 || index === report.trend.length - 1) drawText(cover, item.label, x - 4, 318, 5.4, false, muted, Math.max(18, trendGroupWidth));
    });
    cover.drawRectangle({ x: margin, y: 62, width: W - 2 * margin, height: 218, color: white, borderColor: line, borderWidth: 0.8 });
    drawText(cover, 'KATEGORI PENGELUARAN TERATAS', margin + 14, 258, 9, true);
    const topCategories = report.categories.slice(0, 5); const maxCategory = Math.max(1, ...topCategories.map((item) => item.value));
    topCategories.forEach((item, index) => {
      const y = 208 - index * 32; drawText(cover, item.name, margin + 14, y + 8, 7.5, true, navy, 125);
      cover.drawRectangle({ x: margin + 147, y: y + 5, width: 245, height: 9, color: rgb(0.94, 0.95, 0.97) });
      cover.drawRectangle({ x: margin + 147, y: y + 5, width: 245 * item.value / maxCategory, height: 9, color: rose });
      drawText(cover, money(item.value), margin + 402, y + 6, 7.5, true, navy, 105);
    });

    const rows: Array<{ left: string; middle: string; right: string }> = [
      ...report.accounts.map((item) => ({ left: item.name, middle: item.liability ? 'Utang / kartu' : 'Kas / bank', right: `${money(item.balance)}${item.liability ? ' terutang' : ''}` })),
      ...report.holdings.map((item) => ({ left: item.label, middle: `${item.quantity.toLocaleString('id-ID')} ${item.unit}`, right: money(item.value) })),
      ...report.entries.map((item) => ({ left: `${item.date} · ${item.description}`, middle: `${item.category} / ${item.account}`, right: money(item.amount) })),
    ];
    worker.postMessage({ progress: `Menyiapkan ${rows.length} baris rincian…` });
    let page = pdf.addPage([W, H]); header(page, 'RINCIAN AKUN DAN TRANSAKSI');
    const drawTableHeader = (top: number) => { page.drawRectangle({ x: margin, y: top - 7, width: W - 2 * margin, height: 22, color: pale }); drawText(page, 'KETERANGAN', margin + 8, top, 7, true); drawText(page, 'JENIS / AKUN', 315, top, 7, true, muted, 120); drawText(page, 'NOMINAL', 455, top, 7, true, muted, 100); return top - 28; };
    let y = drawTableHeader(750);
    for (let index = 0; index < rows.length; index += 1) {
      if (y < 58) { page = pdf.addPage([W, H]); header(page, 'RINCIAN AKUN DAN TRANSAKSI'); y = drawTableHeader(755); }
      const item = rows[index]; drawText(page, item.left, margin + 8, y, 7.2, false, navy, 265); drawText(page, item.middle, 315, y, 6.8, false, muted, 120); drawText(page, item.right, 455, y, 7, true, navy, 100);
      page.drawLine({ start: { x: margin, y: y - 5 }, end: { x: W - margin, y: y - 5 }, thickness: 0.35, color: line }); y -= 21;
      worker.postMessage({ progress: `Menyusun rincian laporan (${index + 1}/${rows.length})…` });
      if ((index + 1) % 5 === 0 || index === rows.length - 1) await new Promise((resolve) => setTimeout(resolve, 0));
    }
    for (let index = 0; index < report.receipts.length; index += 1) {
      const receipt = report.receipts[index]; worker.postMessage({ progress: `Memasukkan bon ${index + 1}/${report.receipts.length}…` });
      try {
        const bytes = Uint8Array.from(atob(receipt.data.split(',')[1] ?? ''), (char) => char.charCodeAt(0));
        if (receipt.type === 'application/pdf') {
          const source = await PDFDocument.load(bytes); const copied = await pdf.copyPages(source, source.getPageIndices()); copied.forEach((item) => pdf.addPage(item));
        } else {
          const bitmap = await createImageBitmap(new Blob([bytes], { type: receipt.type }));
          const imageScale = Math.min(1, 1800 / Math.max(bitmap.width, bitmap.height));
          const canvas = new OffscreenCanvas(Math.max(1, Math.round(bitmap.width * imageScale)), Math.max(1, Math.round(bitmap.height * imageScale))); const context = canvas.getContext('2d');
          if (!context) throw new Error('Canvas worker tidak tersedia.');
          context.fillStyle = '#fff'; context.fillRect(0, 0, canvas.width, canvas.height); context.drawImage(bitmap, 0, 0); bitmap.close();
          const compressed = new Uint8Array(await (await canvas.convertToBlob({ type: 'image/jpeg', quality: 0.72 })).arrayBuffer());
          const image = await pdf.embedJpg(compressed); const receiptPage = pdf.addPage([W, H]); header(receiptPage, 'BON / BUKTI TRANSAKSI');
          drawText(receiptPage, `${receipt.date} · ${receipt.description}`, margin, 742, 8);
          const scale = Math.min((W - 92) / image.width, 650 / image.height); const imageW = image.width * scale; const imageH = image.height * scale;
          receiptPage.drawImage(image, { x: (W - imageW) / 2, y: 52 + (650 - imageH) / 2, width: imageW, height: imageH });
        }
      } catch { /* A corrupt attachment does not prevent downloading the financial report. */ }
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
    worker.postMessage({ progress: 'Menyimpan file PDF…' });
    const bytes = await pdf.save(); const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
    worker.postMessage({ bytes: buffer }, [buffer]);
  } catch (error) {
    worker.postMessage({ error: error instanceof Error ? error.message : 'Pembuatan PDF gagal.' });
  }
};
