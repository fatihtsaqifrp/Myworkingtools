import { useEffect, useRef, useState } from 'react';
import { ADDRESS_FIELDS, type AddressFile, type MailingState } from '../../../utils/smart-mailing/model';
import { importAddresses, validAddressFile } from '../../../utils/smart-mailing/storage';
import { Button, Field, useMailingText, type Update } from './controls';

function takeFile(file: File, signal: AbortSignal) {
  return file.arrayBuffer().then((bytes) => new Promise<AddressFile>((resolve, reject) => {
    signal.throwIfAborted();
    const worker = new Worker(new URL('../../../workers/smart-mailing-import.worker.ts', import.meta.url), { type: 'module' });
    const cleanup = () => { worker.terminate(); signal.removeEventListener('abort', abort); };
    const abort = () => { cleanup(); reject(signal.reason); };
    signal.addEventListener('abort', abort, { once: true });
    worker.onmessage = ({ data }) => {
      cleanup();
      if (data.error) reject(new Error(data.error));
      else resolve(data.result);
    };
    worker.onerror = (error) => { cleanup(); reject(new Error(error.message || 'Workbook worker unavailable.')); };
    worker.postMessage({ bytes, file: file.name }, [bytes]);
  }));
}

export default function ImportExport({ state, update }: { state: MailingState; update: Update }) {
  const { en, t } = useMailingText();
  const [pending, setPending] = useState<AddressFile | null>(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [reviewPage, setReviewPage] = useState(0);
  const active = useRef<AbortController | null>(null);
  useEffect(() => () => active.current?.abort(), []);
  async function importFile(file: File) {
    if (busy) return;
    if (file.size > 20 * 1024 * 1024) { setMessage(t('File melebihi batas 20 MB.', 'The file exceeds 20 MB.')); return; }
    const controller = new AbortController();
    active.current = controller;
    setPending(null);
    setBusy(true);
    setMessage('');
    try {
      const value = /\.json$/i.test(file.name) ? JSON.parse(await file.text()) as unknown : await takeFile(file, controller.signal);
      controller.signal.throwIfAborted();
      if (!validAddressFile(value)) throw new Error(t('Format buku alamat tidak valid.', 'Invalid address book file.'));
      setPending(value);
      setReviewPage(0);
    } catch (error) {
      if (!controller.signal.aborted) setMessage(error instanceof Error ? error.message : String(error));
    } finally {
      if (active.current === controller) { setBusy(false); active.current = null; }
    }
  }
  async function exportAddress(format: 'json' | 'csv' | 'xlsx') {
    try {
      const { downloadFile } = await import('../../../utils/smart-mailing/download');
      if (format === 'json') {
        const file: AddressFile = { version: 1, addresses: state.addresses, report: state.report };
        downloadFile('smart-mailing-addresses.json', JSON.stringify(file, null, 2), 'application/json');
        return;
      }
      const headers = [...ADDRESS_FIELDS, 'roles', 'favorite', 'verification'];
      const table = [headers, ...state.addresses.map((address) => [
        ...ADDRESS_FIELDS.map((field) => address.fields[field] ?? ''), address.roles.join(', '), String(address.favorite), address.verification,
      ])];
      if (format === 'xlsx') {
        const xlsx = await import('xlsx');
        const workbook = xlsx.utils.book_new();
        xlsx.utils.book_append_sheet(workbook, xlsx.utils.aoa_to_sheet(table), 'Addresses');
        downloadFile('smart-mailing-addresses.xlsx', xlsx.write(workbook, { type: 'array', bookType: 'xlsx' }), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      } else {
        const { default: papa } = await import('papaparse');
        downloadFile('smart-mailing-addresses.csv', '\uFEFF' + papa.unparse(table, { escapeFormulae: true }), 'text/csv;charset=utf-8');
      }
    } catch (error) { setMessage(error instanceof Error ? error.message : String(error)); }
  }
  const report = pending?.report ?? state.report;
  const reason = (value: string) => ({
    'unmarked-content': t('Isi tanpa penanda', 'Unmarked content'),
    'missing-company': t('Nama perusahaan kosong', 'Company name missing'),
    'missing-address': t('Alamat kosong', 'Street address missing'),
    'ambiguous-company': t('Nama perusahaan ambigu', 'Ambiguous company name'),
  })[value] ?? value;
  return <div className="smail-stack">
    <section className="smail-panel smail-stack">
      <h2>{t('Impor buku alamat atau seed privat', 'Import addresses or a private seed')}</h2>
      <p>{t('Pilih workbook Excel, CSV, atau JSON. Seed privat cukup dimuat sekali pada browser ini. File dan hasil impor diproses di perangkat Anda.', 'Choose an Excel, CSV, or JSON file. Load a private seed once per browser. Files and imported data are processed on your device.')}</p>
      <Field label={t('File alamat', 'Address file')}><input type="file" accept=".xlsx,.xls,.csv,.json" disabled={busy} onChange={(event) => {
        const file = event.target.files?.[0];
        event.target.value = '';
        if (file) void importFile(file);
      }}/></Field>
      {busy && <div className="smail-row"><progress aria-label={t('Membaca file', 'Reading file')}/><Button onClick={() => active.current?.abort()}>{t('Batalkan impor', 'Cancel import')}</Button></div>}
      {pending && <div className="smail-row">
        <span>{pending.addresses.length} {t('alamat siap ditambahkan', 'addresses ready to add')}</span>
        <Button className="smail-primary" onClick={() => {
          const alreadyLoaded = Boolean(pending.seedVersion && state.seedVersions.includes(pending.seedVersion));
          if (update((current) => importAddresses(current, pending))) {
            setPending(null);
            setMessage(alreadyLoaded ? t('Versi seed ini sudah dimuat.', 'This seed version has already been loaded.')
              : t('Impor tersimpan. Alamat yang sudah ada dipertahankan.', 'Import saved. Existing addresses were preserved.'));
          }
        }}>{t('Terapkan impor', 'Apply import')}</Button>
        <Button onClick={() => setPending(null)}>{t('Batal', 'Cancel')}</Button>
      </div>}
      {message && <p role="status">{message}</p>}
    </section>
    {report && <section className="smail-panel smail-stack">
      <h2>{t('Laporan pembacaan Excel', 'Excel parsing report')}</h2>
      <div className="smail-row smail-metrics">
        <span><b>{report.found}</b> {t('blok ditemukan', 'blocks found')}</span>
        <span><b>{report.processed}</b> {t('diproses', 'processed')}</span>
        <span><b>{report.duplicates}</b> {t('duplikat', 'duplicates')}</span>
        <span><b>{report.review.length}</b> {t('perlu ditinjau', 'to review')}</span>
      </div>
      {report.review.slice(reviewPage * 25, reviewPage * 25 + 25).map(({ source, reason: issue }, index) => <details key={index}>
        <summary>{reason(issue)} · {[source.sheet, source.cells].filter(Boolean).join(' ')}</summary><pre className="smail-audit">{source.raw}</pre>
      </details>)}
      {report.review.length > 25 && <div className="smail-row"><Button disabled={reviewPage === 0} onClick={() => setReviewPage(reviewPage - 1)}>{t('Sebelumnya', 'Previous')}</Button>
        <span>{reviewPage + 1} / {Math.ceil(report.review.length / 25)}</span><Button disabled={(reviewPage + 1) * 25 >= report.review.length} onClick={() => setReviewPage(reviewPage + 1)}>{t('Berikutnya', 'Next')}</Button></div>}
    </section>}
    <section className="smail-panel smail-stack">
      <h2>{t('Ekspor buku alamat', 'Export address book')}</h2>
      <div className="smail-row">{(['xlsx', 'csv', 'json'] as const).map((format) => <Button key={format} disabled={!state.addresses.length} onClick={() => void exportAddress(format)}>{format.toUpperCase()}</Button>)}</div>
      <small>{en ? 'JSON includes source references and raw import data. Use Local Backup for templates, history and binary assets.' : 'JSON menyertakan referensi sumber dan data mentah impor. Gunakan Backup Lokal untuk template, riwayat, dan aset biner.'}</small>
    </section>
  </div>;
}
