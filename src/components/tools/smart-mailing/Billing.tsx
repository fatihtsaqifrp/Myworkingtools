import { useEffect, useMemo, useRef, useState } from 'react';
import { Button, Field, useDebounced, useMailingText } from './controls';
import { downloadFile } from '../../../utils/smart-mailing/download';
import { costCenterKey, type Address, type CostCenter } from '../../../utils/smart-mailing/model';
import { parsePages } from '../../../utils/smart-mailing/print';
import { billingContacts, indexBillingClinicNames, indexBillingRecipients } from '../../../utils/billing/addresses';
import { readBillingWorkbook, starterWorkbook, todayInJakarta, validDate, type BillingWorkbook } from '../../../utils/billing/workbook';
import {
  billingArchive, billingTags, billingValues, DOCX_TYPE, documentKinds, readMark, readTemplate, renderBillingDocument, starterTemplate,
  type BillingIdentity, type BillingKind, type BillingMark, type BillingTemplates,
} from '../../../utils/billing/documents';
import { costCenterCode, emptyBillingMaster, readBillingMaster, updateBillingMaster } from '../../../utils/billing/master';
import { billingPacketSheetCount, renderBillingPacket, renderBillingSheets, setupBillingPrintWindow } from '../../../utils/billing/print-layout';
import { billingPaperDimensions, billingSlots, defaultBillingPrintSettings, type BillingPrintSettings } from '../../../utils/billing/print-settings';
import { BillingPrintOptions } from './BillingPrintOptions';

const emptyIdentity: BillingIdentity = { company: '', city: '', signer: '', role: '', bank: '', period: '', description: '', notes: '' };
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
type Images = Partial<Record<typeof imageKinds[number], { name: string; mark: BillingMark }>>;

function DocumentPreview({ bytes, kind, settings }: { bytes: readonly ArrayBuffer[]; kind: BillingKind; settings: BillingPrintSettings }) {
  const viewport = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const { t } = useMailingText();
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  useEffect(() => {
    const element = host.current;
    const view = viewport.current;
    if (!element || !view) return;
    setStatus('loading');
    const shadow = element.shadowRoot ?? element.attachShadow({ mode: 'open' });
    const content = document.createElement('div');
    shadow.replaceChildren(content);
    const { width, height } = billingPaperDimensions(settings);
    const resize = () => {
      const pixelsPerMm = 96 / 25.4;
      const widthFit = view.clientWidth / (width * pixelsPerMm + 16);
      const maxHeight = parseFloat(getComputedStyle(view).maxHeight);
      const heightFit = kind === 'kwitansi' && settings.receiptsPerSheet === 2 && Number.isFinite(maxHeight)
        ? (maxHeight - 24) / (height * pixelsPerMm) : 1;
      content.style.zoom = String(Math.min(.9, widthFit, heightFit));
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(view);
    let active = true;
    void renderBillingSheets(content, kind, bytes.length, settings, (index) => bytes[index]).then(() => {
      if (active) { view.scrollTop = 0; setStatus('ready'); }
    }).catch(() => {
      if (!active) return;
      content.replaceChildren();
      setStatus('error');
    });
    return () => { active = false; observer.disconnect(); content.remove(); };
  }, [bytes, kind, settings]);
  return <div className="smail-preview-viewport smail-billing-preview" ref={viewport} aria-busy={status === 'loading'}>
    {status === 'loading' && <p role="status">{t('Memuat pratinjau…', 'Loading preview…')}</p>}
    {status === 'error' && <p role="status">{t('Pratinjau gagal dimuat. DOCX tetap dapat diunduh.', 'Preview failed. You can still download the DOCX.')}</p>}
    <div ref={host} />
  </div>;
}

export default function Billing({ addressBook, costCenters, defaultSenderId, onOpenAddresses, active }: {
  addressBook: Address[];
  costCenters?: Record<string, CostCenter>;
  defaultSenderId: string;
  onOpenAddresses: (code?: string, codes?: string[]) => void;
  active: boolean;
}) {
  const { t } = useMailingText();
  const [workbook, setWorkbook] = useState<BillingWorkbook | null>(null);
  const [sheetIndex, setSheetIndex] = useState(0);
  const [rowIndex, setRowIndex] = useState(0);
  const [date, setDate] = useState(todayInJakarta);
  const [identity, setIdentity] = useState(emptyIdentity);
  const [senderId, setSenderId] = useState<string>();
  const [templateCenterKey, setTemplateCenterKey] = useState('');
  const [master, setMaster] = useState(emptyBillingMaster);
  const [defaultTemplates, setDefaultTemplates] = useState<BillingTemplates>();
  const [templateProblem, setTemplateProblem] = useState('');
  const [images, setImages] = useState<Images>({});
  const [kind, setKind] = useState<BillingKind>('kwitansi');
  const [selection, setSelection] = useState<'all' | 'workbook' | 'current' | 'range'>('all');
  const [printSettings, setPrintSettings] = useState(defaultBillingPrintSettings);
  const [range, setRange] = useState('');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const [status, setStatus] = useState('');
  const sheet = workbook?.sheets[sheetIndex];
  const row = sheet?.rows[rowIndex];
  const allInvoiceCount = workbook?.sheets.reduce((count, entry) => count + entry.rows.length, 0) ?? 0;
  const validIssueDate = validDate(date) && !(workbook?.date1904 && date < '1904-01-01');
  const labels = { billing: 'Billing', kwitansi: t('Kwitansi', 'Billing receipt'), 'tanda-terima': t('Tanda terima', 'Delivery acknowledgment') };
  const label = (entry: BillingKind) => labels[entry];
  const marks = useMemo(() => imageKinds.flatMap((entry) => images[entry]?.mark ?? []), [images]);
  const senders = addressBook.filter((entry) => entry.roles.includes('sender'));
  const issuer = senders.find((entry) => entry.id === (senderId ?? defaultSenderId));
  const matchRecipient = useMemo(() => indexBillingRecipients(addressBook), [addressBook]);
  const contacts = useMemo(() => new Map(addressBook.map((entry) => [entry.id, entry])), [addressBook]);
  const addresses = useMemo(() => ({ issuer, recipient: matchRecipient, centers: costCenters, contacts }), [issuer, matchRecipient, costCenters, contacts]);
  const templateCenters = useMemo(() => {
    const clinicName = indexBillingClinicNames(addressBook);
    return Object.values(costCenters ?? {}).map((entry) => ({
      key: costCenterKey(entry.code),
      code: entry.accountingCode || entry.code,
      clinic: clinicName(entry),
      masterKey: costCenterKey(entry.profileCode ?? ''),
    })).sort((a, b) => (a.clinic || a.code).localeCompare(b.clinic || b.code));
  }, [addressBook, costCenters]);
  const templateCenter = templateCenters.find((entry) => entry.key === templateCenterKey);
  const templateMasters = new Set(templateCenters.map((entry) => entry.masterKey).filter(Boolean));
  const unitSelected = Boolean(templateCenter && templateMasters.has(templateCenter.key));
  const templateOutlets = unitSelected
    ? templateCenters.filter((entry) => entry.masterKey === templateCenter?.key)
    : templateCenter ? [templateCenter] : [];
  const missingClinic = templateOutlets.find((entry) => !entry.clinic);
  const routing = row && billingContacts(addresses, row);
  const centerCodes = useMemo(() => sheet?.rows.map(costCenterCode) ?? [], [sheet]);
  const recipient = row && matchRecipient(row.customer);
  const previewIdentity = useDebounced(identity, 160);

  useEffect(() => {
    let current = true;
    void readBillingMaster().then((value) => {
      if (current) setMaster(value);
    }).catch((error) => {
      if (current) setProblem(error instanceof Error ? error.message : String(error));
    });
    return () => { current = false; };
  }, []);

  useEffect(() => {
    let current = true;
    void Promise.all([starterTemplate('billing'), starterTemplate('kwitansi'), starterTemplate('tanda-terima')])
      .then(([billing, kwitansi, acknowledgment]) => {
        if (current) setDefaultTemplates({ billing, kwitansi, 'tanda-terima': acknowledgment });
      }).catch((error) => {
        if (current) setTemplateProblem(error instanceof Error ? error.message : String(error));
      });
    return () => { current = false; };
  }, []);

  const templates = useMemo(() => {
    if (!defaultTemplates) return undefined;
    const activeTemplates = { ...defaultTemplates };
    for (const entry of documentKinds) {
      const custom = master.templates.find((option) => option.id === master.chosen[entry] && option.kind === entry);
      if (custom) activeTemplates[entry] = custom.bytes;
    }
    return activeTemplates;
  }, [defaultTemplates, master.chosen, master.templates]);

  const preview = useMemo(() => {
    if (!active || !row || !templates || !validIssueDate) return undefined;
    try {
      return { bytes: renderBillingDocument(templates[kind], billingValues(row, date, previewIdentity, addresses), marks) };
    } catch (error) {
      return { error: error instanceof Error ? error.message : String(error) };
    }
  }, [active, row, templates, validIssueDate, kind, date, previewIdentity, addresses, marks]);

  const batchRows = useMemo(() => {
    if (selection === 'workbook') return workbook?.sheets.flatMap((entry) => entry.rows) ?? [];
    if (!sheet || !row) return [];
    if (selection === 'current') return [row];
    if (selection === 'all') return sheet.rows;
    try {
      return range.trim() ? parsePages(range, sheet.rows.length).map((index) => sheet.rows[index - 1]) : undefined;
    } catch {
      return undefined;
    }
  }, [selection, workbook, sheet, row, range]);

  const sheetPreview = useMemo(() => {
    if (!preview?.bytes || !templates) return undefined;
    const index = row ? batchRows?.indexOf(row) ?? -1 : -1;
    if (kind !== 'kwitansi' || printSettings.receiptsPerSheet === 1 || index < 0 || !batchRows) {
      return { bytes: [preview.bytes] };
    }
    const start = index - index % 2;
    try {
      return { bytes: batchRows.slice(start, start + 2).map((entry) => entry === row ? preview.bytes
        : renderBillingDocument(templates[kind], billingValues(entry, date, previewIdentity, addresses), marks)) };
    } catch (error) {
      return { error: error instanceof Error ? error.message : String(error) };
    }
  }, [preview, templates, row, batchRows, kind, printSettings.receiptsPerSheet, date, previewIdentity, addresses, marks]);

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
    setSheetIndex(0);
    setRowIndex(0);
    setSelection('all');
    setRange('');
    if (file) void run(async () => setWorkbook(await readBillingWorkbook(file)));
  }

  function selectedRows() {
    if (batchRows) return batchRows;
    throw new Error(t('Isi rentang dengan nomor urut invoice yang valid, misalnya 1-3, 7.', 'Enter valid invoice positions, for example 1-3, 7.'));
  }

  function printBatch(packet = false) {
    if (!templates || !validIssueDate || busy) return;
    const tab = window.open('', '_blank');
    if (!tab) {
      setProblem(t('Izinkan tab baru untuk membuka lembar cetak.', 'Allow a new tab to open the print sheets.'));
      return;
    }
    void run(async () => {
      try {
        const rows = selectedRows();
        if (!rows.length) throw new Error(t('Pilih minimal satu invoice.', 'Select at least one invoice.'));
        const totalSheets = packet ? billingPacketSheetCount(rows.length, printSettings) : Math.ceil(rows.length / billingSlots(printSettings, kind));
        const packetName = rows.length === 1
          ? rows[0].invoice.replace(/[<>:"/\\|?*]+/g, '-').slice(0, 100)
          : date;
        const title = packet ? `Billing - ${packetName}` : label(kind);
        const { root, button, status: printStatus } = setupBillingPrintWindow(tab, title,
          t('Cetak / Simpan PDF', 'Print / Save PDF'), t('Kembali ke layout', 'Back to layout'), printSettings);
        const documentAt = (index: number, entry: BillingKind) => {
          if (tab.closed) throw new Error(t('Tab cetak ditutup.', 'The print tab was closed.'));
          try {
            return renderBillingDocument(templates[entry], billingValues(rows[index], date, identity, addresses), marks);
          } catch (error) {
            const message = error instanceof Error ? error.message : String(error);
            throw new Error(`${rows[index].invoice} · ${label(entry)} — ${message}`);
          }
        };
        const progress = (done: number) => {
          if (tab.closed) throw new Error(t('Tab cetak ditutup.', 'The print tab was closed.'));
          const text = t(`Menyiapkan ${done} dari ${totalSheets} halaman…`, `Preparing ${done} of ${totalSheets} pages…`);
          printStatus.textContent = text;
          setStatus(text);
        };
        progress(0);
        if (packet) await renderBillingPacket(root, rows.length, printSettings, documentAt, progress);
        else await renderBillingSheets(root, kind, rows.length, printSettings, documentAt, progress);
        printStatus.textContent = t(
          `${totalSheets} halaman · Pilih printer atau Simpan sebagai PDF di dialog cetak.`,
          `${totalSheets} pages · Choose a printer or Save as PDF in the print dialog.`,
        );
        button.disabled = false;
        setStatus(t('Pratinjau cetak siap.', 'Print preview is ready.'));
        tab.focus();
      } catch (error) {
        tab.close();
        throw error;
      }
    });
  }

  function downloadWorkbookTemplate() {
    if (!templateCenter || !templateOutlets.length || missingClinic) return;
    void run(async () => {
      const code = templateCenter.code.replace(/[<>:"/\\|?*]+/g, '-').slice(0, 100);
      downloadFile(`kertas-kerja-billing-${code}.xlsx`, await starterWorkbook(templateOutlets, unitSelected ? 1 : 100),
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    });
  }

  function downloadArchive() {
    if (!workbook || !sheet || !templates || !validIssueDate || selection === 'workbook') return;
    void run(async () => {
      const rows = selectedRows();
      if (!rows.length) return;
      const bytes = await billingArchive({
        workbook, sheet, rows, date, identity, templates, addresses, marks,
        progress: (done) => setStatus(t(`Menyiapkan ${done} dari ${rows.length} invoice…`, `Preparing ${done} of ${rows.length} invoices…`)),
      });
      downloadFile(`billing-${date}.zip`, bytes, 'application/zip');
      setStatus(t('ZIP dengan DOCX dan salinan Excel bertanggal siap.', 'ZIP with DOCX files and a dated Excel copy is ready.'));
    });
  }

  return <div className="smail-stack">
    <section className="smail-panel smail-stack" aria-labelledby="billing-title">
      <div>
        <h2 id="billing-title">{t('Billing, kwitansi, dan tanda terima', 'Billing, receipts and delivery acknowledgments')}</h2>
        <p className="smail-muted">{t('Unggah Excel, pilih dokumen, lalu cetak.', 'Upload Excel, choose the document, then print.')}</p>
      </div>
      <fieldset className="smail-stack" disabled={busy}>
        <div className="smail-fields">
          <Field label={t('Kertas kerja Excel (.xlsx)', 'Excel worksheet (.xlsx)')}>
            <input type="file" accept=".xlsx" onChange={(event) => importSheet(event.currentTarget.files?.[0])} />
          </Field>
          <Field label={t('Tanggal untuk baris kosong (WIB)', 'Date for undated rows (Jakarta time)')}>
            <input type="date" value={date} min={workbook?.date1904 ? '1904-01-01' : '1900-01-01'} max="9999-12-31" onChange={(event) => setDate(event.target.value)} />
          </Field>
          <Field label={t('Uraian pembayaran default (opsional)', 'Default payment description (optional)')}>
            <input value={identity.description} onChange={(event) => setIdentity({ ...identity, description: event.target.value })}
              placeholder={t('Contoh: Medical check-up karyawan', 'Example: Employee medical check-up')} />
            <small>{t('Dipakai jika kolom Uraian Pembayaran di Excel kosong.', 'Used when the Excel payment description is blank.')}</small>
          </Field>
        </div>
        {sheet && <div className="smail-fields">
          {(workbook?.sheets.length ?? 0) > 1 && <Field label="Sheet">
            <select value={sheetIndex} onChange={(event) => { setSheetIndex(Number(event.target.value)); setRowIndex(0); setRange(''); if (selection === 'workbook') setSelection('all'); }}>
              {workbook?.sheets.map((entry, index) => <option value={index} key={entry.name}>{entry.name}</option>)}
            </select>
          </Field>}
          <Field label={t('Invoice untuk pratinjau', 'Invoice to preview')}>
            <select value={rowIndex} disabled={!sheet.rows.length} onChange={(event) => setRowIndex(Number(event.target.value))}>
              {!sheet.rows.length && <option value="0">{t('Belum ada invoice yang valid', 'No valid invoices')}</option>}
              {sheet.rows.map((entry, index) => <option key={entry.rowIndex} value={index}>{index + 1}. {entry.invoice} — {entry.customer}</option>)}
            </select>
          </Field>
          <Field label={routing?.center?.issuerId ? t('Alamat penerbit cadangan', 'Fallback issuer address') : t('Alamat penerbit', 'Issuer address')}>
            <select value={issuer?.id ?? ''} onChange={(event) => setSenderId(event.target.value)}>
              <option value="">{t('Kolom Alamat pada Excel', 'Excel address column')}</option>
              {senders.map((entry) => <option key={entry.id} value={entry.id}>{[entry.fields.companyName, entry.fields.branch, entry.fields.city].filter(Boolean).join(' — ') || entry.fields.address}</option>)}
            </select>
          </Field>
        </div>}
        {sheet?.skipped.length ? <p className="smail-issue" role="status">
          {t('Periksa nomor invoice ganda, debitur, nominal angka, atau tanggal di baris Excel berikut.', 'Check duplicate invoice numbers, customer, numeric amount, or date on these Excel rows.')}
          {' '}{sheet.skipped.slice(0, 20).join(', ')}{sheet.skipped.length > 20 && ` +${sheet.skipped.length - 20}`}
        </p> : null}
        <div className="smail-row smail-split">
          {row && <div className="smail-muted">
            <p>{t('Outlet dari Excel', 'Outlet from Excel')}{row.clinic ? ` — ${row.clinic}` : ` — ${t('Kosong', 'Empty')}`}</p>
            <p>{t('Alamat penerbit', 'Issuer address')} — {routing?.issuer ? routing.issuer.fields.companyName || t('Buku Alamat', 'Address Book') : t('Kolom Alamat Excel', 'Excel address column')}</p>
            {!!routing?.code && <p>Cost center — {routing.code}{routing.profile ? ` · ${routing.profile.code}` : ''}{routing.collector ? ` · ${t('Penagih', 'Collector')} ${routing.collector.fields.pic || routing.collector.fields.companyName || ''}` : ''}</p>}
            {kind !== 'kwitansi' && <p>{t('Alamat penerima', 'Recipient address')} — {recipient
              ? t('Buku Alamat', 'Address Book')
              : recipient === null ? t('Nama atau alias cocok dengan beberapa entri', 'Multiple entries match the name or alias')
                : t('Belum cocok dengan nama atau alias di Buku Alamat', 'No matching name or alias in the Address Book')}</p>}
          </div>}
          <Button onClick={() => onOpenAddresses(routing?.record?.code ?? routing?.code, centerCodes)}>{t('Kelola Buku Alamat', 'Manage addresses')}</Button>
        </div>
        <details>
          <summary>{t('Unduh kertas kerja dari Cost Center', 'Download worksheet from a cost center')}</summary>
          <div className="smail-row smail-bottom">
            <Field label={t('Cost Center untuk kertas kerja', 'Cost center for worksheet')}>
              <select disabled={!templateCenters.length} value={templateCenter?.key ?? ''}
                onChange={(event) => setTemplateCenterKey(event.target.value)}>
                <option value="">{t('Pilih Cost Center', 'Select a cost center')}</option>
                {templateCenters.filter((entry) => templateMasters.has(entry.key)).map((entry) =>
                  <option key={entry.key} value={entry.key}>{entry.code}{t(' — semua outlet', ' — all outlets')}</option>)}
                {templateCenters.filter((entry) => !templateMasters.has(entry.key)).map((entry) =>
                  <option key={entry.key} value={entry.key}>{entry.clinic ? `${entry.code} — ${entry.clinic}` : entry.code}</option>)}

              </select>
            </Field>
            <Button disabled={!templateOutlets.length || Boolean(missingClinic)} className="smail-primary" onClick={downloadWorkbookTemplate}>
              {t('Unduh template Excel', 'Download Excel template')}
            </Button>
            {missingClinic && <Button onClick={() => onOpenAddresses(missingClinic.key, centerCodes)}>
              {t(`Lengkapi Nama Klinik untuk ${missingClinic.code}`, `Set clinic name for ${missingClinic.code}`)}
            </Button>}
          </div>
          {unitSelected && <p className="smail-muted">{t(
            `Satu Excel untuk ${templateOutlets.length} outlet. Salin baris outlet jika perlu membuat lebih dari satu invoice.`,
            `One workbook for ${templateOutlets.length} outlets. Copy an outlet’s row for additional invoices.`,
          )}</p>}
          {!templateCenters.length && <p className="smail-muted">{t(
            'Tambahkan atau impor Cost Center dari Buku Alamat terlebih dahulu.',
            'Add or import a cost center in the Address Book first.',
          )}</p>}
        </details>
        <details>
          <summary>{t('Template, stempel, dan pengaturan lain', 'Templates, stamps and other settings')}</summary>
          <div className="smail-stack">
            <div className="smail-fields">
              {documentKinds.map((entry) => <div className="smail-stack" key={entry}>
                <Field label={`Template ${label(entry)}`}>
                  <select value={master.chosen[entry] ?? ''} onChange={(event) => {
                    const id = event.target.value;
                    void run(async () => setMaster(await updateBillingMaster((current) => ({
                      ...current, chosen: { ...current.chosen, [entry]: id || undefined },
                    }))));
                  }}>
                    <option value="">{t('Template bawaan', 'Default template')}</option>
                    {master.templates.filter((option) => option.kind === entry).map((option) =>
                      <option value={option.id} key={option.id}>{option.name}</option>)}
                  </select>
                </Field>
                <Field label={`Template ${label(entry)} (.docx)`}>
                  <input type="file" accept=".docx" onChange={(event) => {
                    const file = event.currentTarget.files?.[0];
                    event.currentTarget.value = '';
                    if (!file) return;
                    void run(async () => {
                      const bytes = await readTemplate(file);
                      const id = crypto.randomUUID();
                      setMaster(await updateBillingMaster((current) => ({
                        ...current,
                        templates: [...current.templates, { id, kind: entry, name: file.name, bytes }],
                        chosen: { ...current.chosen, [entry]: id },
                      })));
                    });
                  }} />
                </Field>
                <div className="smail-row">
                  <Button onClick={() => void run(async () => downloadFile(`template-${entry}.docx`, await starterTemplate(entry), DOCX_TYPE))}>
                    {t('Unduh bawaan', 'Download default')}
                  </Button>
                  {master.chosen[entry] && <Button onClick={() => {
                    const id = master.chosen[entry];
                    void run(async () => setMaster(await updateBillingMaster((current) => ({
                      ...current,
                      templates: current.templates.filter((option) => option.id !== id),
                      chosen: current.chosen[entry] === id ? { ...current.chosen, [entry]: undefined } : current.chosen,
                    }))));
                  }}>{t('Hapus template ini', 'Remove this template')}</Button>}
                </div>
              </div>)}
            </div>
            <div className="smail-fields">
              {imageKinds.map((entry) => <div className="smail-stack" key={entry}>
                <Field label={entry === 'stamp' ? t('Stempel (PNG/JPG)', 'Stamp (PNG/JPG)') : t('Tanda tangan (PNG/JPG)', 'Signature (PNG/JPG)')}>
                  <input type="file" accept="image/png,image/jpeg" onChange={(event) => {
                    const file = event.currentTarget.files?.[0];
                    if (file) void run(async () => setImages({ ...images, [entry]: { name: file.name, mark: await readMark(file) } }));
                    event.currentTarget.value = '';
                  }} />
                </Field>
                {images[entry] && <div className="smail-row">
                  <small>{images[entry].name}</small>
                  <Button onClick={() => setImages({ ...images, [entry]: undefined })}>{t('Lepas gambar', 'Remove image')}</Button>
                </div>}
              </div>)}
            </div>
            <details>
              <summary>{t('Isi tambahan dokumen', 'Additional document fields')}</summary>
              <div className="smail-fields">
                {identityFields.map(([key, id, en]) => <Field key={key} label={t(id, en)}>
                  <input value={identity[key]} maxLength={key === 'notes' ? 500 : 160} onChange={(event) => setIdentity({ ...identity, [key]: event.target.value })} />
                </Field>)}
              </div>
            </details>
            <details>
              <summary>{t('Tag untuk template Word', 'Word template tags')}</summary>
              <p className="smail-muted">{t('Pakai tag agar data berubah mengikuti invoice dan Buku Alamat. Teks yang diketik langsung di Word akan tetap tercetak.', 'Use tags to fill data from Excel and the Address Book. Text typed directly in Word is printed as written.')}</p>
              <p className="smail-muted"><code>{billingTags.slice(0, 4).map((tag) => `{${tag}}`).join(' ')}</code> {t('wajib. {TanggalTerbit} bisa menggantikan {Tanggal}.', 'are required. {TanggalTerbit} can replace {Tanggal}.')}</p>
              <p className="smail-muted"><code>{billingTags.slice(4).map((tag) => `{${tag}}`).join(' ')}</code></p>
              <p className="smail-muted">{t('Untuk stempel dan tanda tangan, letakkan tag ini pada paragraf tersendiri.', 'For stamps and signatures, put this tag in its own paragraph.')} <code>{'{@Bubuhan}'}</code></p>
              {!!sheet?.headers.length && <p className="smail-muted">{t('Tag judul kolom Excel', 'Excel header tags')} <code>{sheet.headers.map((tag) => `{${tag}}`).join(' ')}</code></p>}
            </details>
          </div>
        </details>
      </fieldset>
    </section>

    {sheet?.rows.length ? <section className="smail-panel smail-stack" aria-labelledby="billing-preview">
      <div className="smail-row smail-split">
        <h2 id="billing-preview">{t('Pratinjau cetak dan PDF', 'Print and PDF preview')}</h2>
        <div className="smail-row">
          {documentKinds.map((entry) => <Button key={entry} disabled={busy} aria-pressed={kind === entry} className={kind === entry ? 'smail-active' : ''} onClick={() => setKind(entry)}>{label(entry)}</Button>)}
        </div>
      </div>
      <BillingPrintOptions settings={printSettings} onChange={setPrintSettings} kind={kind} labels={labels} disabled={busy} />
      <p className="smail-muted">{printSettings.paper} · {printSettings.landscape ? t('Lanskap', 'Landscape') : t('Potret', 'Portrait')} · {kind === 'kwitansi' && sheetPreview?.bytes
        ? t(`Pratinjau lembar kwitansi (${sheetPreview.bytes.length} invoice)`, `Receipt sheet preview (${sheetPreview.bytes.length} invoices)`)
        : t('Pratinjau invoice terpilih', 'Preview of selected invoice')}</p>
      <fieldset disabled={busy} className="smail-row smail-bottom">
        <Field label={t('Invoice untuk diproses', 'Invoices to process')}>
          <select value={selection} onChange={(event) => {
            const value = event.target.value;
            if (value === 'all' || value === 'workbook' || value === 'current' || value === 'range') setSelection(value);
          }}>
            <option value="all">{t(`Semua invoice (${sheet.rows.length})`, `All invoices (${sheet.rows.length})`)}</option>
            {allInvoiceCount > sheet.rows.length && <option value="workbook">{t(`Semua sheet untuk PDF (${allInvoiceCount})`, `All sheets for PDF (${allInvoiceCount})`)}</option>}
            <option value="current">{t('Invoice pada pratinjau', 'Invoice in preview')}</option>
            <option value="range">{t('Rentang nomor urut', 'Range of invoice positions')}</option>
          </select>
        </Field>
        {selection === 'range' && <Field label={t('Rentang nomor urut', 'Range of invoice positions')}>
          <input value={range} placeholder="1-3, 7" onChange={(event) => setRange(event.target.value)} />
        </Field>}
        <Button className="smail-primary" disabled={!templates || !validIssueDate} onClick={() => printBatch(true)}>{t('Pratinjau paket PDF', 'Preview PDF packet')}</Button>
        <Button disabled={!templates || !validIssueDate} onClick={() => printBatch()}>{t('Cetak', 'Print')} {label(kind)}</Button>
        <Button disabled={!templates || !validIssueDate || selection === 'workbook'} onClick={downloadArchive}>{t('Unduh ZIP dan Excel', 'Download ZIP and Excel')}</Button>
        <Button disabled={!preview?.bytes} onClick={() => preview?.bytes && downloadFile(`${kind}.docx`, preview.bytes, DOCX_TYPE)}>{t('Unduh DOCX invoice terpilih', 'Download selected invoice DOCX')}</Button>
      </fieldset>
      {!validIssueDate && <p className="smail-issue" role="alert">{t('Isi tanggal yang valid.', 'Enter a valid date.')}</p>}
      {preview?.error && <p className="smail-issue" role="alert">{preview.error}</p>}
      {sheetPreview?.error && <p className="smail-issue" role="alert">{sheetPreview.error}</p>}
      {sheetPreview?.bytes && <DocumentPreview bytes={sheetPreview.bytes} kind={kind} settings={printSettings} />}
    </section> : null}
    {(problem || templateProblem) && <p className="smail-issue" role="alert">{problem || templateProblem}</p>}
    {status && <p role="status" className="smail-muted">{status}</p>}
  </div>;
}
