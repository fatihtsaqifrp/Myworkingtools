import type { dailyInsights, menstrualTimeline } from './menstrual-daily.mjs';

export async function cycleReport(start: string, end: string, timeline: ReturnType<typeof menstrualTimeline>, data: ReturnType<typeof dailyInsights>) {
  const { PDFDocument, StandardFonts, rgb } = await import('pdf-lib');
  const pdf = await PDFDocument.create();
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const ink = rgb(0.12, 0.16, 0.23);
  const rose = rgb(0.52, 0.08, 0.23);
  const periods = timeline.periods.filter(p => p.startDate <= end && p.endDate >= start);
  const newPage = () => {
    const page = pdf.addPage([595, 842]);
    page.drawRectangle({ x: 0, y: 746, width: 595, height: 96, color: rose });
    const white = rgb(1, 1, 1);
    page.drawText('Ringkasan siklus menstruasi', { x: 36, y: 794, font: bold, size: 20, color: white });
    page.drawText(start + '   -   ' + end + '     /     Data pribadi', { x: 36, y: 769, font: regular, size: 11, color: white });
    page.drawText('Berdasarkan catatan pengguna. Tidak mencakup prediksi atau catatan bebas.', { x: 36, y: 26, font: regular, size: 9, color: ink });
    page.drawText(String(pdf.getPageCount()), { x: 540, y: 26, font: bold, size: 10, color: ink });
    return page;
  };
  let page = newPage();
  let y = 714;
  function row(text: string, heading = false) {
    const font = heading ? bold : regular;
    const size = heading ? 12 : 10;
    // Imported symptom labels may contain characters outside Helvetica.
    const words = text.replace(/[^ -~]/g, '?').split(' ');
    let line = '';
    function write() {
      if (y < 55) { page = newPage(); y = 714; }
      page.drawText(line, { x: 36, y, font, size, color: heading ? rose : ink });
      y -= heading ? 21 : 16;
    }
    for (const word of words) {
      if (font.widthOfTextAtSize(line + ' ' + word, size) > 515) { write(); line = ''; }
      line += (line ? ' ' : '') + word;
    }
    write();
  }
  const flows = new Map<string, number>();
  for (let time = Date.parse(start); time <= Date.parse(end); time += 86400000) {
    const flow = timeline.flowOn(new Date(time).toISOString().slice(0, 10));
    if (flow && flow !== 'Tidak ada') flows.set(flow, (flows.get(flow) ?? 0) + 1);
  }
  row('Intensitas dari rentang dan catatan harian', true);
  row([...flows].map(([flow, n]) => flow + ' (' + n + ' hari)').join(', ') || 'Tidak ada perdarahan tercatat.');
  const starts = periods.map(period => period.startDate).filter(date => date >= start);
  if (starts.length >= 2) {
    const average = (Date.parse(starts[starts.length - 1]) - Date.parse(starts[0])) / 86400000 / (starts.length - 1);
    row(`Rata-rata siklus dalam laporan - ${average.toFixed(1)} hari dari ${starts.length - 1} jarak antarhaid`);
  }
  y -= 10;
  row('Catatan harian', true);
  row(data.days.length + ' hari dicatat   /   ' + data.changes + ' kali ganti pembalut');
  row(data.meanPain === null ? 'Nyeri belum dicatat' : `Skala nyeri diisi ${data.painDays} hari - rata-rata ${data.meanPain.toFixed(1)}/10, tertinggi ${data.maxPain}/10`);
  for (const group of [{ label: 'Gejala', counts: data.symptoms }, ...data.wellbeing]) {
    if (group.counts.length) row(group.label + ' - ' + group.counts.map(([label, n]) => label + ' (' + n + ' hari)').join(', '));
  }
  y -= 10;
  row('Haid yang tercatat dalam rentang laporan', true);
  if (!periods.length) row('Belum ada haid tercatat.');
  for (const period of periods) {
    const from = period.startDate < start ? start : period.startDate;
    const to = period.endDate > end ? end : period.endDate;
    const duration = (Date.parse(to) - Date.parse(from)) / 86400000 + 1;
    const status = from !== period.startDate || to !== period.endDate ? 'Sebagian periode' : period.finished ? 'Selesai' : 'Akhir belum dikonfirmasi';
    row(`${from}   -   ${to}     /     ${duration} hari     /     ${status}`);
  }
  if (data.days.length) {
    y -= 10;
    row('Rincian per tanggal', true);
    for (const day of data.days) {
      const details = [day.date, 'Aliran ' + (timeline.flowOn(day.date) ?? 'belum dicatat'),
        day.pain !== undefined && 'Nyeri ' + day.pain + '/10', day.symptoms.join(', '),
        day.mood, day.energy && 'Energi ' + day.energy, day.sleep && 'Tidur ' + day.sleep,
        day.padChanges?.length && day.padChanges.length + ' kali ganti'];
      row(details.filter(Boolean).join('   /   '));
    }
  }
  return new Blob([new Uint8Array(await pdf.save())], { type: 'application/pdf' });
}
