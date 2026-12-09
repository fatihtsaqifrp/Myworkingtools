import { useEffect, useMemo, useRef, useState } from 'react';
import { buildLayout } from '../../../utils/smart-mailing/layout';
import type { JobSnapshot } from '../../../utils/smart-mailing/model';
import { readAssets } from '../../../utils/smart-mailing/assets';
import { downloadFile } from '../../../utils/smart-mailing/download';
import { Button, Field, issueText, useMailingText } from './controls';
import type { PDFDocumentProxy, RenderTask } from 'pdfjs-dist';

type Output = { bytes: Uint8Array | null; warnings: string[]; errors: string[] };
const empty: Output = { bytes: null, warnings: [], errors: [] };

export default function PrintPreview({ snapshot, record, onSaveBatch }: {
  snapshot: JobSnapshot; record: (status: 'generated' | 'print-requested', pages: number) => void;
  onSaveBatch?: () => void;
}) {
  const { en, t } = useMailingText();
  const layout = useMemo(() => buildLayout(snapshot), [snapshot]);
  const [rendered, setRendered] = useState<{ snapshot: JobSnapshot; output: Output } | null>(null);
  const [progress, setProgress] = useState([0, 0]);
  const [page, setPage] = useState(1);
  const [zoom, setZoom] = useState(1);
  const [range, setRange] = useState('');
  const [message, setMessage] = useState('');
  const [retry, setRetry] = useState(0);
  const [cancelled, setCancelled] = useState(false);
  const [printing, setPrinting] = useState(false);
  const [documentProxy, setDocumentProxy] = useState<PDFDocumentProxy | null>(null);
  const [viewportWidth, setViewportWidth] = useState(400);
  const worker = useRef<Worker | null>(null);
  const stopGeneration = useRef<() => void>(() => undefined);
  const canvas = useRef<HTMLCanvasElement>(null);
  const viewport = useRef<HTMLDivElement>(null);
  const pendingPrint = useRef(false);
  const output = rendered?.snapshot === snapshot ? rendered.output : empty;
  const previewPage = Math.max(1, Math.min(page, layout.pages.length));
  const needAssets = snapshot.template.elements.some((item) => item.assetId || item.style.family?.startsWith('asset:')
    || item.bindings.some((line) => line.style.family?.startsWith('asset:'))) || snapshot.template.style.family.startsWith('asset:');

  useEffect(() => {
    setProgress([0, 0]);
    setCancelled(false);
    setMessage('');
    if (!layout.pages.length || layout.errors.length) return;
    let alive = true;
    const load = async () => {
      try {
        const assets = needAssets ? await readAssets() : {};
        if (!alive) return;
        const instance = new Worker(new URL('../../../workers/smart-mailing-pdf.worker.ts', import.meta.url), { type: 'module' });
        worker.current = instance;
        const complete = (result: Output) => {
          if (!alive || worker.current !== instance) return;
          worker.current = null;
          instance.terminate();
          setRendered({ snapshot, output: result });
        };
        instance.onmessage = ({ data }) => {
          if (data.result) complete(data.result);
          else if (data.error) complete({ ...empty, errors: [data.error] });
          else setProgress([data.completed, data.total]);
        };
        instance.onerror = (error) => complete({ ...empty, errors: [error.message || 'PDF worker unavailable.'] });
        instance.postMessage({ snapshot, assets, english: snapshot.english ?? en });
      } catch (error) {
        if (alive) setRendered({ snapshot, output: { ...empty, errors: [error instanceof Error ? error.message : String(error)] } });
      }
    };
    const timer = window.setTimeout(() => void load(), 240);
    const stop = () => {
      alive = false;
      window.clearTimeout(timer);
      worker.current?.terminate();
      worker.current = null;
    };
    stopGeneration.current = stop;
    return stop;
  }, [snapshot, layout, needAssets, retry, en]);

  useEffect(() => {
    setDocumentProxy(null);
    if (!output.bytes) return;
    let destroy: (() => void) | undefined;
    let alive = true;
    void import('../../../utils/smart-mailing/pdf-preview').then(async ({ pdfjsLib }) => {
      if (!alive) return;
      const task = pdfjsLib.getDocument({ data: output.bytes!.slice(), useSystemFonts: true });
      destroy = () => { void task.destroy(); };
      const pdf = await task.promise;
      if (alive) setDocumentProxy(pdf);
    }).catch((error) => { if (alive) setMessage(String(error.message ?? error)); });
    return () => { alive = false; destroy?.(); };
  }, [output.bytes]);

  useEffect(() => {
    const element = viewport.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => setViewportWidth(entry.contentRect.width));
    observer.observe(element);
    return () => observer.disconnect();
  }, [Boolean(output.bytes)]);

  useEffect(() => {
    if (!documentProxy || !canvas.current || !output.bytes) return;
    let task: RenderTask | undefined;
    let active = true;
    void documentProxy.getPage(previewPage).then(async (pdfPage) => {
      if (!active || !canvas.current) return;
      const width = pdfPage.getViewport({ scale: 1 }).width;
      const scale = Math.min(1.8, (Math.max(100, viewportWidth - 28)) / width) * zoom;
      const ratio = Math.min(window.devicePixelRatio, 2);
      const view = pdfPage.getViewport({ scale: scale * ratio });
      canvas.current.width = Math.floor(view.width);
      canvas.current.height = Math.floor(view.height);
      canvas.current.style.width = Math.floor(view.width / ratio) + 'px';
      canvas.current.style.height = Math.floor(view.height / ratio) + 'px';
      task = pdfPage.render({ canvas: canvas.current, viewport: view });
      await task.promise;
    }).catch((error) => { if (active && error?.name !== 'RenderingCancelledException') setMessage(String(error.message ?? error)); });
    return () => { active = false; task?.cancel(); };
  }, [documentProxy, previewPage, viewportWidth, zoom, output.bytes]);

  const errors = [...new Set([...layout.errors, ...output.errors])];
  const warnings = [...new Set([...layout.warnings, ...output.warnings])];
  const busy = !cancelled && !errors.length && layout.pages.length > 0 && rendered?.snapshot !== snapshot;
  const ready = !busy && !errors.length && Boolean(output.bytes);
  const duplex = snapshot.mode === 'duplex' ? snapshot.paper.duplex : undefined;
  const preview = layout.pages[previewPage - 1];

  async function act(action: 'download' | 'print' | 'test' | 'front' | 'back') {
    if (!output.bytes || !ready || pendingPrint.current) return;
    const tab = action === 'download' ? null : window.open('', '_blank');
    if (action !== 'download' && !tab) { setMessage(issueText('popup-blocked', en)); return; }
    if (tab) tab.opener = null;
    setMessage('');
    pendingPrint.current = true;
    setPrinting(true);
    try {
      if (action === 'download') {
        downloadFile('smart-mailing.pdf', output.bytes.buffer as ArrayBuffer, 'application/pdf');
        record('generated', layout.pages.length);
        return;
      }
      const { parsePages, printPdf } = await import('../../../utils/smart-mailing/print');
      const pages = action === 'test' ? [previewPage] : action === 'front' || action === 'back'
        ? layout.pages.flatMap((item, index) => item.face === action ? [index + 1] : [])
        : parsePages(range, layout.pages.length);
      await printPdf(tab!, output.bytes, pages, action === 'front' || action === 'back' || action === 'test' ? undefined : duplex);
      record('print-requested', layout.pages.length);
      setMessage(t('PDF dibuka. Jika dialog tidak muncul, gunakan perintah Cetak di penampil PDF.', 'PDF opened. If the dialog does not appear, use Print in the PDF viewer.'));
    } catch (error) { tab?.close(); setMessage(issueText(error instanceof Error ? error.message : String(error), en)); }
    finally { pendingPrint.current = false; setPrinting(false); }
  }

  return <section className="smail-panel smail-stack smail-preview">
    <div className="smail-row smail-split">
      <h2>{t('Pratinjau PDF', 'PDF preview')}</h2>
      {onSaveBatch && <Button disabled={!ready || printing} onClick={onSaveBatch}>{t('Simpan batch', 'Save batch')}</Button>}
    </div>
    <div className="smail-row smail-metrics">
      <span><b>{layout.letters}</b> {t('surat', 'mailings')}</span><span><b>{layout.boxes}</b> {t('kotak', 'boxes')}</span>
      <span><b>{layout.pages.length}</b> {t('halaman', 'pages')}</span><span><b>{layout.sheets}</b> {t('lembar estimasi', 'estimated sheets')}</span>
    </div>
    {errors.length > 0 && <div className="smail-issue" role="alert">
      {errors.slice(0, 8).map((issue) => <p key={issue}>{issueText(issue, en)}</p>)}
      {errors.length > 8 && <details><summary>{t('Masalah lain', 'More issues')} ({errors.length - 8})</summary>
        {errors.slice(8).map((issue) => <p key={issue}>{issueText(issue, en)}</p>)}
      </details>}
    </div>}
    {warnings.length > 0 && <details className="smail-issue"><summary>{t('Catatan pratinjau', 'Preview notices')} ({warnings.length})</summary>
      {warnings.map((issue) => <p key={issue}>{issueText(issue, en)}</p>)}
    </details>}
    {busy && <div className="smail-row"><progress aria-label={t('Membuat PDF', 'Generating PDF')} max={progress[1] || 1} value={progress[1] ? progress[0] : undefined}/>
      <span>{progress[1] ? `${progress[0]} / ${progress[1]}` : t('Menyiapkan PDF…', 'Preparing PDF…')}</span>
      <Button onClick={() => {
        stopGeneration.current(); setCancelled(true);
      }}>{t('Batalkan', 'Cancel')}</Button>
    </div>}
    {cancelled && <Button onClick={() => setRetry(retry + 1)}>{t('Buat ulang pratinjau', 'Regenerate preview')}</Button>}
    {output.bytes && <>
      <div className="smail-row smail-preview-tools">
        <Button disabled={previewPage === 1} aria-label={t('Halaman sebelumnya', 'Previous page')} onClick={() => setPage(previewPage - 1)}>‹</Button>
        <Field label={t('Halaman PDF', 'PDF page')}><input type="number" min={1} max={layout.pages.length} value={previewPage} onChange={(event) => {
          if (event.target.value) setPage(Math.round(Number(event.target.value)));
        }}/></Field>
        <span>/ {layout.pages.length}</span>
        <Button disabled={previewPage === layout.pages.length} aria-label={t('Halaman berikutnya', 'Next page')} onClick={() => setPage(previewPage + 1)}>›</Button>
        <Button aria-label={t('Perkecil PDF', 'Zoom PDF out')} disabled={zoom <= 0.5} onClick={() => setZoom(zoom - 0.25)}>−</Button>
        <Button onClick={() => setZoom(1)}>{Math.round(zoom * 100)}%</Button>
        <Button aria-label={t('Perbesar PDF', 'Zoom PDF in')} disabled={zoom >= 3} onClick={() => setZoom(zoom + 0.25)}>+</Button>
        {preview.face !== 'single' && <small>{preview.face === 'front' ? t('Depan', 'Front') : t('Belakang', 'Back')}</small>}
        {!!preview.group && <small>{preview.group}</small>}
      </div>
      <div className="smail-preview-viewport" ref={viewport}><canvas ref={canvas} aria-label={t('Halaman pratinjau PDF', 'PDF preview page')}/></div>
    </>}
    {!snapshot.shipments.length && <div className="smail-empty">{t('Pilih alamat untuk melihat tata letak cetak.', 'Select addresses to see the print layout.')}</div>}
    <div className="smail-actions-bar smail-stack">
      <div className="smail-row smail-bottom">
        <Field label={t('Rentang cetak (kosong = semua)', 'Print range (blank = all)')}><input placeholder="1-3, 5" value={range} disabled={!ready} onChange={(event) => setRange(event.target.value)}/></Field>
        <Button className="smail-primary" disabled={!ready || printing} onClick={() => void act('print')}>{t('Cetak', 'Print')}</Button>
        <Button disabled={!ready || printing} onClick={() => void act('download')}>{t('Unduh PDF', 'Download PDF')}</Button>
        <Button disabled={!ready || printing} onClick={() => void act('test')}>{t('Cetak halaman uji', 'Print test page')}</Button>
      </div>
      {duplex?.startsWith('manual') && <div className="smail-stack">
        <p>{t('Uji satu lembar. Cetak sisi depan, masukkan kembali kertas sesuai arah dan urutan printer, lalu cetak sisi belakang. Gunakan pilihan sisi balik yang sama saat pengujian.', 'Test one sheet. Print the fronts, reload the stack in the orientation and order required by your printer, then print the backs. Use the same flip edge during testing.')}</p>
        <div className="smail-row">
          <Button disabled={!ready || printing} onClick={() => void act('front')}>{t('Cetak depan', 'Print fronts')}</Button>
          <Button disabled={!ready || printing} onClick={() => void act('back')}>{t('Cetak belakang', 'Print backs')}</Button>
        </div>
      </div>}
      <small>{t('Di dialog cetak, pilih ukuran kertas yang sama dan Actual Size / 100%.', 'In the print dialog, choose the matching paper size and Actual Size / 100%.')}</small>
      {message && <p role="status">{message}</p>}
    </div>
  </section>;
}
