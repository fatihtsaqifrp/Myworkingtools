import { useEffect, useRef, useState } from 'react';
import { Button, Field, useMailingText } from './controls';
import { downloadFile } from '../../../utils/smart-mailing/download';
import { readBillingWorkbook, todayInJakarta, validDate, type BillingRow, type BillingWorkbook } from '../../../utils/billing/workbook';
import {
  billingArchive, billingTags, billingValues, DOCX_TYPE, documentKinds, readMark, readTemplate, renderBillingDocument, starterTemplate,
  type BillingIdentity, type BillingKind, type BillingMark, type BillingTemplates,
} from '../../../utils/billing/documents';

const emptyIdentity: BillingIdentity = { company: '', city: '', signer: '', role: '', bank: '', period: '', notes: '' };
const identityFields = [
  ['company', 'Nama penerbit', 'Issuer name'],
  ['city', 'Kota penerbit', 'City of issue'],
  ['signer', 'Nama penandatangan', 'Signer name'],
  ['role', 'Jabatan', 'Title'],
  ['bank', 'Bank dan rekening', 'Bank and account'],
  ['period', 'Periode layanan jika kosong', 'Service period when missing'],
  ['notes', 'Catatan tanda terima', 'Delivery note'],
] as const;
const imageKinds = ['stamp', 'signature'] as const;
const noImages = { stamp: null, signature: null };
type Documents = Record<BillingKind, ArrayBuffer>;
type Images = Record<typeof imageKinds[number], { name: string; mark: BillingMark } | null>;
interface Prepared {
  documents: Documents;
  templates: BillingTemplates;
  row: BillingRow;
}

function DocumentPreview({ bytes }: { bytes: ArrayBuffer }) {
  const host = useRef<HTMLDivElement>(null);
  const { t } = useMailingText();
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  useEffect(() => {
    const element = host.current;
    if (!element) return;
    const shadow = element.shadowRoot ?? element.attachShadow({ mode: 'open' });
    const container = document.createElement('div');
    container.inert = true;
    let active = true;
    shadow.replaceChildren(container);
    void import('docx-preview').then(({ renderAsync }) => renderAsync(bytes, container, container, {
      useBase64URL: true, renderAltChunks: false, renderChanges: false, renderComments: false,
      inWrapper: true, className: 'billing-document',
    })).then(() => {
      if (!active) return;
      container.querySelectorAll('a').forEach((link) => link.removeAttribute('href'));
      container.inert = false;
      setStatus('ready');
    }).catch(() => {
      if (!active) return;
      container.replaceChildren();
      setStatus('error');
    });
    return () => { active = false; container.remove(); };
  }, [bytes]);
  return <div className="smail-preview-viewport" aria-busy={status === 'loading'}>
    {status === 'loading' && <p role="status">{t('Memuat pratinjau…', 'Loading preview…')}</p>}
    {status === 'error' && <p role="status">{t('Pratinjau gagal dimuat. Dokumen bisa diunduh dan dibuka di Word.', 'Preview failed. Download the document and open it in Word.')}</p>}
    <div ref={host} />
  </div>;
}

function renderPair(templates: BillingTemplates, values: Record<string, string>, marks: BillingMark[] = []): Documents {
  const render = (kind: BillingKind) => {
    try {
      return renderBillingDocument(templates[kind], values, marks);
    } catch (error) {
      throw new Error(`${kind === 'kwitansi' ? 'Kwitansi' : 'Tanda terima'}: ${error instanceof Error ? error.message : String(error)}`);
    }
  };
  return { kwitansi: render('kwitansi'), 'tanda-terima': render('tanda-terima') };
}

export default function Billing() {
  const { t } = useMailingText();
  const [workbook, setWorkbook] = useState<BillingWorkbook | null>(null);
  const [sheetIndex, setSheetIndex] = useState(0);
  const [rowIndex, setRowIndex] = useState(0);
  const [date, setDate] = useState(todayInJakarta);
  const [identity, setIdentity] = useState(emptyIdentity);
  const [files, setFiles] = useState<Partial<Record<BillingKind, File>>>({});
  const [images, setImages] = useState<Images>(noImages);
  const [prepared, setPrepared] = useState<Prepared | null>(null);
  const [previewRevision, setPreviewRevision] = useState(0);
  const [kind, setKind] = useState<BillingKind>('kwitansi');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const [status, setStatus] = useState('');
  const sheet = workbook?.sheets[sheetIndex];
  const row = sheet?.rows[rowIndex];
  const label = (entry: BillingKind) => entry === 'kwitansi'
    ? t('Kwitansi', 'Billing receipt') : t('Tanda terima', 'Delivery acknowledgment');
  const marksOf = (entries: Images) => imageKinds.flatMap((entry) => entries[entry]?.mark ?? []);

  const run = async (operation: () => Promise<void>) => {
    setBusy(true);
    setProblem('');
    setStatus('');
    try {
      await operation();
    } catch (error) {
      setProblem(error instanceof Error ? error.message : String(error));
      setStatus('');
    } finally {
      setBusy(false);
    }
  };

  function importSheet(file?: File) {
    setWorkbook(null);
    setPrepared(null);
    setSheetIndex(0);
    setRowIndex(0);
    if (file) void run(async () => setWorkbook(await readBillingWorkbook(file)));
  }

  function prepare() {
    if (!row || !validDate(date)) return;
    void run(async () => {
      const [kwitansi, acknowledgment] = await Promise.all(documentKinds.map((entry) => {
        const file = files[entry];
        return file ? readTemplate(file) : starterTemplate(entry);
      }));
      const templates: BillingTemplates = { kwitansi, 'tanda-terima': acknowledgment };
      const documents = renderPair(templates, billingValues(row, date, identity), marksOf(images));
      setPrepared({ templates, documents, row });
      setPreviewRevision((revision) => revision + 1);
      setKind('kwitansi');
    });
  }

  function applyImage(entry: typeof imageKinds[number], file?: File) {
    if (!prepared) return;
    void run(async () => {
      const next = { ...images, [entry]: file ? { name: file.name, mark: await readMark(file) } : null };
      const documents = renderPair(prepared.templates, billingValues(prepared.row, date, identity), marksOf(next));
      setImages(next);
      setPrepared({ ...prepared, documents });
      setPreviewRevision((revision) => revision + 1);
    });
  }

  function downloadArchive(all: boolean) {
    if (!workbook || !sheet || !prepared) return;
    const rows = all ? sheet.rows : [prepared.row];
    void run(async () => {
      const archive = await billingArchive({
        workbook, sheet, rows, date, identity, templates: prepared.templates, marks: marksOf(images),
        progress: (done) => setStatus(t(`Menyiapkan invoice ${done} dari ${rows.length}…`, `Preparing invoice ${done} of ${rows.length}…`)),
      });
      downloadFile(`billing-${date}.zip`, archive, 'application/zip');
      setStatus(t(`ZIP siap. ${rows.length} pasang dokumen dan satu kertas kerja.`, `ZIP ready. ${rows.length} document pairs and one worksheet.`));
    });
  }

  return <div className="smail-stack">
    <section className="smail-panel smail-stack" aria-labelledby="billing-title">
      <div>
        <h2 id="billing-title">{t('Billing dan tanda terima', 'Billing and delivery acknowledgments')}</h2>
        <p className="smail-muted">{t('Buat satu kwitansi penagihan dan satu tanda terima per nomor invoice dari Excel.', 'Create one billing receipt and one delivery acknowledgment per invoice number in Excel.')}</p>
      </div>
      <fieldset className="smail-stack" disabled={busy} onChange={() => { setPrepared(null); setStatus(''); setProblem(''); }}>
        <div className="smail-fields">
          <Field label={t('Kertas kerja Excel (.xlsx)', 'Excel worksheet (.xlsx)')}>
            <input type="file" accept=".xlsx" onChange={(event) => importSheet(event.currentTarget.files?.[0])} />
          </Field>
          <Field label={t('Tanggal untuk baris yang belum bertanggal (WIB)', 'Default date for undated rows (Jakarta time)')}>
            <input type="date" value={date} min={workbook?.date1904 ? '1904-01-01' : '1900-01-01'} max="9999-12-31" onChange={(event) => setDate(event.target.value)} />
          </Field>
        </div>
        {workbook && <div className="smail-fields">
          {workbook.sheets.length > 1 && <Field label="Sheet">
            <select value={sheetIndex} onChange={(event) => { setSheetIndex(Number(event.target.value)); setRowIndex(0); }}>
              {workbook.sheets.map((entry, index) => <option value={index} key={entry.name}>{entry.name}</option>)}
            </select>
          </Field>}
          <Field label={t('Invoice untuk pratinjau', 'Invoice to preview')}>
            <select value={rowIndex} disabled={!sheet?.rows.length} onChange={(event) => setRowIndex(Number(event.target.value))}>
              {!sheet?.rows.length && <option value="0">{t('Belum ada baris invoice yang valid', 'No valid invoice rows')}</option>}
              {sheet?.rows.map((entry, index) => <option key={entry.rowIndex} value={index}>{entry.invoice} — {entry.customer}</option>)}
            </select>
          </Field>
        </div>}
        {sheet?.skipped.length ? <p className="smail-issue" role="status">
          {t('Periksa nomor invoice ganda, debitur, nominal angka, atau tanggal di baris Excel berikut.', 'Check duplicate invoice numbers, customer, numeric amount, or date on these Excel rows.')}
          {' '}{sheet.skipped.slice(0, 20).join(', ')}{sheet.skipped.length > 20 && ` +${sheet.skipped.length - 20}`}
        </p> : null}
        <details className="smail-details">
          <summary>{t('Opsional: atur penerbit dan template Word', 'Optional: set issuer details and Word templates')}</summary>
          <div className="smail-stack">
            <div className="smail-fields">
              {identityFields.map(([key, id, en]) => <Field key={key} label={t(id, en)}>
                <input value={identity[key]} maxLength={key === 'notes' ? 500 : 160} onChange={(event) => setIdentity({ ...identity, [key]: event.target.value })} />
              </Field>)}
            </div>
            <p className="smail-muted">{t('Pakai template bawaan, unduh untuk diedit, atau unggah template Word sendiri. Ganti data contoh di Word dengan tag, lalu unggah kembali.', 'Use the starter layouts, download and edit them, or upload your own Word templates. Replace sample values in Word with tags before uploading.')}</p>
            <div className="smail-fields">
              {documentKinds.map((entry) => <div className="smail-stack" key={entry}>
                <Field label={`Template ${label(entry)} (.docx)`}>
                  <input type="file" accept=".docx" onChange={(event) => setFiles({ ...files, [entry]: event.currentTarget.files?.[0] })} />
                </Field>
                <div className="smail-row">
                  <Button onClick={() => void run(async () => downloadFile(`template-${entry}.docx`, await starterTemplate(entry), DOCX_TYPE))}>
                    {t('Unduh template', 'Download template')} {label(entry)}
                  </Button>
                  {files[entry] && <Button onClick={(event) => {
                    const input = event.currentTarget.parentElement?.parentElement?.querySelector('input');
                    if (input) input.value = '';
                    setFiles({ ...files, [entry]: undefined });
                    setPrepared(null);
                    setProblem('');
                  }}>{t('Pakai bawaan', 'Use default')}</Button>}
                </div>
              </div>)}
            </div>
            <details>
              <summary>{t('Tag untuk template Word', 'Word template tags')}</summary>
              <p className="smail-muted">{t('Wajib:', 'Required:')} <code>{'{Debitur} {NomorInvoice} {Tanggal} {Jumlah}'}</code></p>
              <p className="smail-muted">{t('Tag {TanggalTerbit} bisa menggantikan {Tanggal}.', '{TanggalTerbit} can replace {Tanggal}.')}</p>
              <p className="smail-muted">{t('Opsional:', 'Optional:')} <code>{billingTags.slice(4).map((tag) => `{${tag}}`).join(' ')}</code></p>
              <p className="smail-muted">{t('Untuk gambar, letakkan tag ini dalam satu paragraf tersendiri di isi dokumen.', 'For images, place this tag in its own paragraph in the document body.')} <code>{'{@Bubuhan}'}</code></p>
              {!!sheet?.headers.length && <p className="smail-muted">{t('Judul kolom Excel juga bisa digunakan persis seperti aslinya.', 'Exact Excel column names also work as tags.')} <code>{sheet.headers.map((tag) => `{${tag}}`).join(' ')}</code></p>}
            </details>
          </div>
        </details>
        <div className="smail-row">
          <Button className="smail-primary" disabled={!row || !validDate(date) || Boolean(workbook?.date1904 && date < '1904-01-01') || busy} onClick={prepare}>
            {t('Buat pratinjau', 'Create preview')}
          </Button>
          {!prepared && marksOf(images).length > 0 && <Button onClick={() => { setImages(noImages); setProblem(''); }}>
            {t('Lepas semua bubuhan', 'Remove all marks')}
          </Button>}
        </div>
      </fieldset>
    </section>

    {prepared && <section className="smail-panel smail-stack" aria-labelledby="billing-preview">
      <h2 id="billing-preview">{t('Pratinjau dokumen', 'Document preview')}</h2>
      <div className="smail-row">
        {documentKinds.map((entry) => <Button key={entry} aria-pressed={kind === entry} className={kind === entry ? 'smail-active' : ''} onClick={() => setKind(entry)}>{label(entry)}</Button>)}
      </div>
      <DocumentPreview key={`${kind}-${previewRevision}`} bytes={prepared.documents[kind]} />
      <fieldset disabled={busy} className="smail-stack">
        <p className="smail-muted">{t('Bubuhkan gambar stempel atau tanda tangan jika diperlukan. Gambar yang dipilih dipakai pada kedua dokumen di ZIP.', 'Add stamp or signature images if needed. The selected images appear on both documents in the ZIP.')}</p>
        <div className="smail-fields">
          {imageKinds.map((entry) => <div className="smail-stack" key={entry}>
            <Field label={entry === 'stamp' ? t('Stempel (PNG/JPG)', 'Stamp (PNG/JPG)') : t('Tanda tangan (PNG/JPG)', 'Signature (PNG/JPG)')}>
              <input type="file" accept="image/png,image/jpeg" onChange={(event) => {
                const file = event.currentTarget.files?.[0];
                if (file) applyImage(entry, file);
                event.currentTarget.value = '';
              }} />
            </Field>
            {images[entry] && <div className="smail-row">
              <small>{images[entry]?.name}</small><Button onClick={() => applyImage(entry)}>{t('Lepas gambar', 'Remove image')}</Button>
            </div>}
          </div>)}
        </div>
        <div className="smail-row">
          <Button className="smail-primary" onClick={() => downloadArchive(false)}>{t('Unduh ZIP invoice ini', 'Download this invoice ZIP')}</Button>
          {(sheet?.rows.length ?? 0) > 1 && <Button disabled={(sheet?.rows.length ?? 0) > 500} onClick={() => downloadArchive(true)}>
            {t(`Unduh ZIP semua (${sheet?.rows.length})`, `Download all (${sheet?.rows.length})`)}
          </Button>}
          <Button onClick={() => downloadFile(`${kind}.docx`, prepared.documents[kind], DOCX_TYPE)}>{t('Unduh DOCX untuk dicetak', 'Download DOCX for printing')}</Button>
        </div>
        {(sheet?.rows.length ?? 0) > 500 && <p className="smail-muted">{t('ZIP semua mendukung maksimal 500 invoice per sheet.', 'Downloading all supports up to 500 invoices per sheet.')}</p>}
        <p className="smail-muted">{t('Cetak DOCX dari Word. ZIP menyertakan salinan Excel dengan tanggal invoice yang terisi.', 'Print the DOCX from Word. The ZIP includes an Excel copy with invoice dates filled in.')}</p>
      </fieldset>
    </section>}
    {problem && <p className="smail-issue" role="alert">{problem}</p>}
    {status && <p role="status" className="smail-muted">{status}</p>}
  </div>;
}
