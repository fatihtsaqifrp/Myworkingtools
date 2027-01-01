import { BackButton } from '../../common/BackButton';
import { lazy, Suspense, useEffect, useState } from 'react';
import { Printer } from 'lucide-react';
import { useLanguage } from '../../../i18n/LanguageContext';
import { freshState, id, type Address, type JobSnapshot, type MailingState, type QueueItem, type Role } from '../../../utils/smart-mailing/model';
import { readBillingMaster } from '../../../utils/billing/master';
import { loadMailing, MAILING_KEY, updateMailing } from '../../../utils/smart-mailing/storage';
import { Button, Field, MailingLanguage } from './controls';
import QuickPrint, { type Draft } from './QuickPrint';
import './smart-mailing.css';

const Billing = lazy(() => import('./Billing'));
const AddressBook = lazy(() => import('./AddressBook'));
const TemplateDesigner = lazy(() => import('./TemplateDesigner'));
const PrintHistory = lazy(() => import('./PrintHistory'));
const ImportExport = lazy(() => import('./ImportExport'));
const SettingsPanel = lazy(() => import('./PaperSettings'));
const tabs = ['quick', 'billing', 'addresses', 'templates', 'history', 'import', 'settings'] as const;

function readWorkspace() {
  try { return { state: loadMailing(localStorage), problem: '' }; }
  catch (error) { return { state: freshState(), problem: error instanceof Error ? error.name : 'Error' }; }
}

export default function SmartMailingTool() {
  const en = useLanguage().language === 'en';
  const t = (id: string, english: string) => en ? english : id;
  const [initial] = useState(readWorkspace);
  const [state, setState] = useState(initial.state);
  const [tab, setTab] = useState<typeof tabs[number]>('quick');
  const [hasOpenedBilling, setHasOpenedBilling] = useState(false);
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [draftNumber, setDraftNumber] = useState(0);
  const [addressContext, setAddressContext] = useState<{ role: Role; query: string; ai: boolean; centerCode?: string; centerCodes?: string[] }>({ role: 'recipient', query: '', ai: false });
  const [message, setMessage] = useState('');
  const [batchSnapshot, setBatchSnapshot] = useState<JobSnapshot | null>(null);
  const [batchName, setBatchName] = useState('');
  const labels = [
    t('Cetak cepat', 'Quick Print'), t('Billing & tanda terima', 'Billing & delivery notes'), t('Buku alamat', 'Address Book'), t('Editor template', 'Template Designer'),
    t('Riwayat cetak', 'Print History'), t('Impor & ekspor', 'Import & Export'), t('Pengaturan', 'Settings'),
  ];
  useEffect(() => {
    const sync = (event: StorageEvent) => {
      if (event.key === MAILING_KEY || event.key === null) {
        const next = readWorkspace();
        if (!next.problem) setState(next.state);
      }
    };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);
  useEffect(() => {
    if (initial.problem || initial.state.costCenters !== undefined) return;
    let active = true;
    void readBillingMaster().then(({ centers }) => {
      if (!active || !centers || !Object.keys(centers).length) return;
      setState(updateMailing(localStorage, (current) => ({
        ...current, costCenters: { ...centers, ...current.costCenters },
      })));
    }).catch(() => {
      if (active) setMessage(en ? 'Existing cost centers could not be imported.' : 'Master cost center lama gagal dimuat.');
    });
    return () => { active = false; };
  }, [en, initial]);
  function update(operation: (current: MailingState) => MailingState) {
    try {
      setState(updateMailing(localStorage, operation));
      setMessage('');
      return true;
    } catch (error) {
      const full = error instanceof Error && error.name === 'QuotaExceededError';
      setMessage(full
        ? t('Penyimpanan lokal penuh. Cadangkan data lalu hapus sebagian riwayat atau batch lama.', 'Local storage is full. Back up your data and delete older jobs or batches.')
        : t('Data lokal tidak bisa dibaca atau disimpan. Pulihkan salinan yang valid melalui Backup Lokal.', 'Local data could not be read or saved. Restore a valid copy using Local Backup.'));
      return false;
    }
  }
  function navigate(next: typeof tabs[number]) {
    setTab(next);
    if (next === 'billing') setHasOpenedBilling(true);
    setMessage('');
    if (next === 'addresses') setAddressContext({ role: 'recipient', query: '', ai: false });
  }
  function goAddresses(role: Role, query = '', ai = false) {
    setAddressContext({ role, query, ai });
    setTab('addresses');
  }
  function goBillingAddresses(code?: string, codes?: string[]) {
    setAddressContext({ role: 'sender', query: '', ai: false, centerCode: code ?? '', centerCodes: codes });
    setTab('addresses');
  }
  function useAddress(address: Address, role: Role) {
    if (role === 'sender') {
      if (!update((current) => ({ ...current, settings: { ...current.settings, senderId: address.id } }))) return;
      if (draft) {
        const snapshot = { ...draft.snapshot, shipments: draft.snapshot.shipments.map((shipment, index) => index === 0 ? { ...shipment, sender: address } : shipment) };
        setDraft({ ...draft, snapshot });
        setDraftNumber(draftNumber + 1);
      }
    } else if (!queue.some((entry) => entry.recipientId === address.id)) {
      setQueue([...queue, { id: id(), recipientId: address.id }]);
    }
    setTab('quick');
  }
  function loadDraft(snapshot: JobSnapshot, latest: boolean) {
    const defaultSender = snapshot.shipments[0]?.sender?.id;
    setDraft({ snapshot, latest });
    setDraftNumber(draftNumber + 1);
    setQueue(snapshot.shipments.flatMap((shipment) => shipment.recipient ? [{
      id: id(), recipientId: shipment.recipient.id,
      senderId: shipment.sender?.id === defaultSender ? undefined : shipment.sender?.id,
      copies: shipment.copies, senderCopies: shipment.senderCopies,
    }] : []));
    setTab('quick');
  }
  function record(snapshot: JobSnapshot, status: 'generated' | 'print-requested', pages: number, existingId?: string) {
    const now = new Date().toISOString();
    const keys = new Set(snapshot.shipments.flatMap((item) => [item.recipient?.id, item.sender?.id]));
    update((current) => ({
      ...current,
      addresses: current.addresses.map((entry) => keys.has(entry.id) ? { ...entry, lastUsedAt: now } : entry),
      history: existingId && current.history.some((entry) => entry.id === existingId)
        ? current.history.map((entry) => entry.id === existingId ? { ...entry, pages,
          status: status === 'print-requested' ? status : entry.status } : entry)
        : [{ id: id(), snapshot, pages, status, createdAt: now }, ...current.history],
    }));
  }
  function saveBatch(snapshot: JobSnapshot) {
    setBatchSnapshot(snapshot);
    setBatchName(snapshot.template.name);
  }
  return <MailingLanguage.Provider value={en}><section className="smail smail-stack">
    <header className="smail-panel smail-header">
      <div className="smail-title-icon"><Printer size={24}/></div>
      <div><h1>{t('Smart Mailing — Cetak Alamat Surat', 'Smart Mailing — Address & Envelope Printing')}</h1>
        <p>{t('Buku alamat lokal, template berukuran fisik, dan cetak banyak surat dalam satu PDF.', 'Local address book, physical-size templates, and one PDF for the whole mailing batch.')}</p></div>
    </header>
    <nav className="smail-tabs" aria-label={t('Navigasi Smart Mailing', 'Smart Mailing navigation')}>
      {tabs.map((entry, index) => <Button key={entry} className={tab === entry ? 'smail-active' : ''} aria-current={tab === entry ? 'page' : undefined} onClick={() => navigate(entry)}>{labels[index]}</Button>)}
    </nav>
    {initial.problem && <p className="smail-issue" role="alert">{t('Penyimpanan Smart Mailing tidak dapat dibaca. Data lama dipertahankan. Gunakan Backup Lokal untuk memulihkan data yang valid.', 'Smart Mailing storage could not be read. Existing data is preserved. Use Local Backup to restore valid data.')}</p>}
    {message && <p className="smail-issue" role="alert">{message}</p>}
    {!state.addresses.length && tab === 'quick' && <div className="smail-panel smail-row smail-split">
      <span>{t('Buku alamat masih kosong. Muat seed privat atau tambahkan alamat pertama.', 'The address book is empty. Load a private seed or add your first address.')}</span>
      <div className="smail-row"><Button onClick={() => navigate('import')}>{t('Impor seed privat', 'Import private seed')}</Button>
        <Button onClick={() => goAddresses('recipient')}>{t('Buka buku alamat', 'Open address book')}</Button></div>
    </div>}
    {draft && tab === 'quick' && <div className="smail-panel smail-row smail-split">
      <span>{t('Mengedit salinan batch', 'Editing a copy of the batch')} · {draft.snapshot.template.name}</span>
      <BackButton onClick={() => { setDraft(null); setQueue([]); setDraftNumber(draftNumber + 1); }}>{t('Kembali ke pengaturan rutin', 'Return to regular setup')}</BackButton>
    </div>}
    {batchSnapshot && <form className="smail-panel smail-row smail-bottom" onSubmit={(event) => {
      event.preventDefault();
      if (batchName.trim() && update((current) => ({ ...current, batches: [...current.batches, { id: id(), name: batchName.trim(), snapshot: batchSnapshot }] }))) setBatchSnapshot(null);
    }}>
      <Field label={t('Nama batch', 'Batch name')}><input required value={batchName} maxLength={500} onChange={(event) => setBatchName(event.target.value)}/></Field>
      <button className="smail-button smail-primary">{t('Simpan batch', 'Save batch')}</button>
      <Button onClick={() => setBatchSnapshot(null)}>{t('Batal', 'Cancel')}</Button>
    </form>}
    <Suspense fallback={<div className="smail-panel">{t('Memuat…', 'Loading…')}</div>}>
      <div hidden={tab !== 'quick'}>
        <QuickPrint key={draftNumber} state={state} update={update} queue={queue} setQueue={setQueue} draft={draft} goAddresses={goAddresses} saveBatch={saveBatch} record={record}/>
      </div>
      {hasOpenedBilling && <div hidden={tab !== 'billing'}>
        <Billing addressBook={state.addresses} costCenters={state.costCenters}
          defaultSenderId={state.settings.senderId || state.settings.defaultSenderId}
          active={tab === 'billing'} onOpenAddresses={goBillingAddresses} />
      </div>}
      {tab === 'addresses' && <AddressBook key={addressContext.role + addressContext.query + addressContext.ai} state={state} update={update}
        initialQuery={addressContext.query} initialRole={addressContext.role} showFinder={addressContext.ai} onChoose={useAddress}
        centerCode={addressContext.centerCode} centerCodes={addressContext.centerCodes}
        onReturnToBilling={addressContext.centerCode === undefined ? undefined : () => navigate('billing')} />}
      {tab === 'templates' && <TemplateDesigner state={state} update={update} error={setMessage}/>}
      {tab === 'history' && <PrintHistory state={state} update={update} edit={loadDraft} record={record} saveBatch={saveBatch}/>}
      {tab === 'import' && <ImportExport state={state} update={update}/>}
      {tab === 'settings' && <SettingsPanel state={state} update={update} error={setMessage}/>}
    </Suspense>
  </section></MailingLanguage.Provider>;
}
