import { lazy, Suspense, useMemo, useRef, useState } from 'react';
import { GripVertical, Star, X } from 'lucide-react';
import { addressName, id, type Address, type JobSnapshot, type MailingState, type QueueItem, type Settings, type Shipment, type Role } from '../../../utils/smart-mailing/model';
import { indexAddresses, searchAddresses } from '../../../utils/smart-mailing/search';
import { Button, Field, NumberField, modes, Toggle, useDebounced, useMailingText, type Update } from './controls';
import { PaperControls } from './PaperSettings';
const PrintPreview = lazy(() => import('./PrintPreview'));

export type Draft = { snapshot: JobSnapshot; latest: boolean };
function compact(address?: Address) {
  if (!address) return undefined;
  return { ...address, sources: [], lastUsedAt: undefined };
}

function SenderPicker({ addresses, value, onChange, label, empty, compact = false }: {
  addresses: Address[]; value: string; onChange: (id: string) => void; label: string; empty: string; compact?: boolean;
}) {
  const { t } = useMailingText();
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const index = useMemo(() => indexAddresses(addresses), [addresses]);
  const debounced = useDebounced(query);
  const results = useMemo(() => searchAddresses(index, debounced), [index, debounced]);
  const current = addresses.find((entry) => entry.id === value);
  return <div className={compact ? 'smail-sender-picker smail-sender-compact' : 'smail-sender-picker'}>
    <Button aria-expanded={open} className="smail-sender-trigger" onClick={() => setOpen(!open)}>{label} · {current ? addressName(current) : empty} <span aria-hidden="true">▾</span></Button>
    {open && <div className="smail-picker smail-stack" onKeyDown={(event) => { if (event.key === 'Escape') setOpen(false); }}>
      <Field label={t('Cari pengirim', 'Search senders')}><input autoFocus type="search" value={query} onChange={(event) => setQuery(event.target.value)}/></Field>
      <Button onClick={() => { onChange(''); setOpen(false); setQuery(''); }}>{empty}</Button>
      <div className="smail-picker-results">
        {results.slice(0, 80).map((address) => <button className="smail-picker-choice" type="button" key={address.id} onClick={() => {
          onChange(address.id); setQuery(''); setOpen(false);
        }}><strong>{addressName(address)}</strong><small>{address.fields.address}</small></button>)}
        {results.length > 80 && <small>{t('Persempit pencarian untuk melihat hasil lain.', 'Refine the search to see other results.')}</small>}
      </div>
    </div>}
  </div>;
}

export default function QuickPrint({ state, update, queue, setQueue, draft, goAddresses, saveBatch, record }: {
  state: MailingState; update: Update; queue: QueueItem[]; setQueue: (queue: QueueItem[]) => void; draft: Draft | null;
  goAddresses: (role: Role, query?: string, ai?: boolean) => void;
  saveBatch: (snapshot: JobSnapshot) => void; record: (snapshot: JobSnapshot, status: 'generated' | 'print-requested', pages: number) => void;
}) {
  const { en, t } = useMailingText();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'favorite' | 'recent'>('all');
  const [showRecipients, setShowRecipients] = useState(true);
  const [group, setGroup] = useState('');
  const [resultLimit, setResultLimit] = useState(60);
  const [queueLimit, setQueueLimit] = useState(60);
  const [draftSettings, setDraftSettings] = useState<Partial<Settings>>({});
  const [initialDate] = useState(() => new Date().toISOString());
  const dragged = useRef<string | null>(null);
  const base = draft?.snapshot;
  const library = useMemo(() => {
    if (!base) return state.addresses;
    const entries = new Map(state.addresses.map((address) => [address.id, address]));
    for (const shipment of base.shipments) {
      for (const address of [shipment.recipient, shipment.sender]) {
        if (address && (!entries.has(address.id) || !draft.latest)) entries.set(address.id, address);
      }
    }
    return [...entries.values()];
  }, [state.addresses, base, draft]);
  const addressById = useMemo(() => new Map(library.map((address) => [address.id, address])), [library]);
  const senders = useMemo(() => library.filter((address) => address.roles.includes('sender')), [library]);
  const index = useMemo(() => indexAddresses(library.filter((address) => address.roles.includes('recipient'))), [library]);
  const debounced = useDebounced(query);
  const activeGroup = state.groups.find((entry) => entry.id === group);
  const results = useMemo(() => {
    const members = activeGroup ? new Set(activeGroup.addressIds) : null;
    return searchAddresses(index, debounced).filter((entry) => (!members || members.has(entry.id))
      && (filter !== 'favorite' || entry.favorite) && (filter !== 'recent' || entry.lastUsedAt));
  }, [index, debounced, filter, activeGroup]);
  const chosen = new Set(queue.map((entry) => entry.recipientId));
  const settings: Settings = base ? {
    ...state.settings, templateId: base.template.id, mode: base.mode, paper: base.paper,
    senderId: base.shipments[0]?.sender?.id ?? '', copies: base.shipments[0]?.copies ?? 1,
    senderCopies: base.shipments[0]?.senderCopies ?? 1, ...draftSettings,
  } : state.settings;
  const settingsPatch = (value: Partial<Settings>) => {
    if (base) setDraftSettings((current) => ({ ...current, ...value }));
    else update((current) => ({ ...current, settings: { ...current.settings, ...value } }));
  };
  const mode = settings.mode;
  const senderId = senders.some((entry) => entry.id === settings.senderId) ? settings.senderId
    : senders.some((entry) => entry.id === settings.defaultSenderId) ? settings.defaultSenderId : '';
  const template = base && !draftSettings.templateId ? base.template
    : state.templates.find((entry) => entry.id === settings.templateId) ?? state.templates.find((entry) => entry.id === settings.defaultTemplateId) ?? state.templates[0];
  const validQueue = queue.filter((item) => item.recipientId && addressById.has(item.recipientId));
  const currentSender = addressById.get(senderId);
  const shipments: Shipment[] = [];
  if ((mode === 'sender' || mode === 'independent') && !validQueue.length) {
    if (currentSender) shipments.push({ sender: compact(currentSender), copies: 0, senderCopies: settings.senderCopies, group: '' });
  } else {
    for (const row of validQueue) {
      const recipient = addressById.get(row.recipientId);
      const sender = addressById.get(row.senderId || senderId);
      const grouping = settings.groupBy;
      let groupName = '';
      if (mode === 'grouped') {
        if (base && !draftSettings.groupBy) {
          groupName = base.shipments.find((shipment) => shipment.recipient?.id === row.recipientId)?.group ?? '';
        }
        groupName ||= (grouping === 'sender' ? sender && addressName(sender)
          : grouping === 'group' ? state.groups.find((entry) => entry.addressIds.includes(row.recipientId))?.name
            : recipient?.fields[grouping]) || t('Tanpa grup', 'Ungrouped');
      }
      shipments.push({
        recipient: compact(recipient), sender: compact(sender), group: groupName,
        copies: row.copies ?? settings.copies, senderCopies: row.senderCopies ?? settings.senderCopies,
      });
    }
  }
  const serialized = template ? JSON.stringify({
    template, paper: settings.paper, mode, shipments, date: base?.date ?? initialDate, english: base?.english ?? en,
  }) : '';
  const snapshot = useMemo(() => serialized ? JSON.parse(serialized) as JobSnapshot : null, [serialized]);

  function selectMany(ids: string[]) {
    const next = ids.filter((key) => !chosen.has(key)).map((recipientId) => ({ id: id(), recipientId }));
    setQueue([...queue, ...next]);
  }
  function reorder(key: string, destination: string) {
    if (key === destination) return;
    const targetIndex = queue.findIndex((entry) => entry.id === destination);
    const entry = queue.find((item) => item.id === key);
    if (!entry || targetIndex < 0) return;
    const next = queue.filter((item) => item.id !== key);
    next.splice(targetIndex, 0, entry);
    setQueue(next);
  }
  function updateRow(key: string, patch: Partial<QueueItem>) {
    setQueue(queue.map((item) => item.id === key ? { ...item, ...patch } : item));
  }
  const groupMembers = activeGroup?.addressIds.filter((key) => addressById.get(key)?.roles.includes('recipient')) ?? [];
  return <div className="smail-quick-grid">
    <div className="smail-stack">
      <section className="smail-panel smail-stack">
        <h2>{t('Pengaturan cetak', 'Print setup')}</h2>
        {mode !== 'recipient' && <div className="smail-stack">
          <SenderPicker addresses={senders} value={senderId} onChange={(senderId) => settingsPatch({ senderId })}
            label={t('Pengirim', 'Sender')} empty={t('Pilih pengirim', 'Choose sender')}/>
          {!senders.length && <Button onClick={() => goAddresses('sender')}>{t('Tambah atau kelola pengirim', 'Add or manage senders')}</Button>}
        </div>}
        <div className="smail-fields">
          <Field label={t('Template', 'Template')}><select value={template?.id ?? ''} onChange={(event) => {
            const selected = state.templates.find((item) => item.id === event.target.value);
            if (selected) settingsPatch({ templateId: selected.id, mode: selected.mode });
          }}>
            {!template && <option value="">{t('Buat template melalui editor', 'Create a template in the designer')}</option>}
            {base && !draftSettings.templateId && <option value={base.template.id}>{base.template.name} · {t('snapshot', 'snapshot')}</option>}
            {state.templates.filter((item) => !base || draftSettings.templateId || item.id !== base.template.id).map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}
          </select></Field>
          <Field label={t('Mode cetak', 'Print mode')}><select value={mode} onChange={(event) => settingsPatch({ mode: event.target.value as Settings['mode'] })}>
            {modes(en).map(({ mode, label }) => <option key={mode} value={mode}>{label}</option>)}
          </select></Field>
          {mode !== 'sender' && <NumberField label={t('Salinan global', 'Global copies')} value={settings.copies} min={mode === 'independent' ? 0 : 1} max={5000} step={1}
            onChange={(copies) => settingsPatch({ copies })}/>}
          {mode === 'sender' || mode === 'independent' ? <NumberField label={t('Salinan pengirim global', 'Global sender copies')} value={settings.senderCopies}
            min={mode === 'independent' ? 0 : 1} max={5000} step={1} onChange={(senderCopies) => settingsPatch({ senderCopies })}/> : null}
          {mode === 'grouped' && <Field label={t('Kelompokkan menurut', 'Group by')}><select value={settings.groupBy} onChange={(event) => settingsPatch({ groupBy: event.target.value as Settings['groupBy'] })}>
            <option value="companyName">{t('Perusahaan', 'Company')}</option><option value="branch">{t('Cabang', 'Branch')}</option>
            <option value="sender">{t('Pengirim', 'Sender')}</option><option value="group">{t('Grup tersimpan', 'Saved group')}</option>
          </select></Field>}
        </div>
        <PaperControls compact paper={settings.paper} onChange={(paper) => settingsPatch({ paper })}/>
        <details><summary>{t('Margin, slot dan duplex', 'Margins, slots and duplex')}</summary><div className="smail-details">
          <PaperControls paper={settings.paper} onChange={(paper) => settingsPatch({ paper })}/>
        </div></details>
      </section>
      <section className="smail-panel smail-stack">
        <div className="smail-row smail-split"><h2>{t('Penerima', 'Recipients')} ({validQueue.length})</h2>
          <Toggle label={t('Tampilkan daftar', 'Show list')} value={showRecipients} onChange={setShowRecipients}/></div>
        {mode === 'sender' && <small>{t('Kosongkan antrean untuk mencetak jumlah global pengirim sekali. Pilih baris jika perlu pengirim berbeda.', 'Clear the queue to print the global sender quantity once. Select rows if you need different senders.')}</small>}
        {showRecipients && <>
          <div className="smail-fields">
            <Field label={t('Cari penerima', 'Search recipients')}><input value={query} type="search" placeholder={t('Perusahaan, cabang, kota…', 'Company, branch, city…')}
              onChange={(event) => { setQuery(event.target.value); setResultLimit(60); }}/></Field>
            <Field label={t('Grup penerima', 'Recipient group')}><select value={group} onChange={(event) => { setGroup(event.target.value); setResultLimit(60); }}>
              <option value="">{t('Semua grup', 'All groups')}</option>{state.groups.map((entry) => <option key={entry.id} value={entry.id}>{entry.name}</option>)}
            </select></Field>
          </div>
          <div className="smail-row">
            {(['all', 'favorite', 'recent'] as const).map((value, index) => <Button key={value} aria-pressed={filter === value} className={filter === value ? 'smail-active' : ''}
              onClick={() => { setFilter(value); setResultLimit(60); }}>{[t('Semua', 'All'), t('Favorit', 'Favorites'), t('Terakhir dipakai', 'Recent')][index]}</Button>)}
          </div>
          <div className="smail-row">
            <Button disabled={!results.length} onClick={() => selectMany(results.map((entry) => entry.id))}>{t('Pilih semua hasil', 'Select all matches')} ({results.length})</Button>
            {activeGroup && <Button disabled={!groupMembers.length} onClick={() => selectMany(groupMembers)}>{t('Pilih semua anggota grup', 'Select all group members')}</Button>}
          </div>
          <div className="smail-picker-results">
            {results.slice(0, resultLimit).map((address) => <label className="smail-list-row smail-check-row" key={address.id}>
              <input type="checkbox" checked={chosen.has(address.id)} onChange={(event) => event.target.checked ? selectMany([address.id])
                : setQueue(queue.filter((entry) => entry.recipientId !== address.id))}/>
              <span className="smail-list-content"><strong>{addressName(address)}</strong><small>{address.fields.address}</small></span>
              {address.favorite && <Star size={14} fill="currentColor" aria-label={t('Favorit', 'Favorite')}/>}
            </label>)}
            {resultLimit < results.length && <Button onClick={() => setResultLimit(resultLimit + 60)}>{t('Tampilkan hasil selanjutnya', 'Show more matches')}</Button>}
          </div>
          {!results.length && <div className="smail-row">
            <Button onClick={() => goAddresses('recipient', query)}>{t('Tambah atau kelola alamat', 'Add or manage addresses')}</Button>
            {query.trim().length >= 3 && <Button onClick={() => goAddresses('recipient', query, true)}>{t('Cari alamat publik dengan Gemini', 'Find public address with Gemini')}</Button>}
          </div>}
        </>}
      </section>
      <section className="smail-panel smail-stack">
        <div className="smail-row smail-split"><h2>{t('Antrean cetak', 'Print queue')}</h2>
          {!!validQueue.length && <Button onClick={() => setQueue([])}>{t('Kosongkan antrean', 'Clear queue')}</Button>}</div>
        {!validQueue.length && <small>{t('Penerima yang dipilih muncul di sini.', 'Selected recipients appear here.')}</small>}
        {validQueue.slice(0, queueLimit).map((item, index) => {
          const address = addressById.get(item.recipientId)!;
          return <article key={item.id} className="smail-queue-row"
            onDragOver={(event) => { if (dragged.current) event.preventDefault(); }}
            onDrop={(event) => { event.preventDefault(); if (dragged.current) reorder(dragged.current, item.id); dragged.current = null; }}>
            <div className="smail-row smail-split">
              <strong><span className="smail-drag" draggable aria-label={t('Seret untuk mengurutkan', 'Drag to reorder')} onDragStart={(event) => {
                event.dataTransfer.setData('text/plain', item.id); dragged.current = item.id;
              }} onDragEnd={() => { dragged.current = null; }}><GripVertical size={16}/></span>{addressName(address)}</strong>
              <div className="smail-row">
                <Button aria-label={t('Geser ke atas', 'Move up')} disabled={index === 0} onClick={() => reorder(item.id, validQueue[index - 1].id)}>↑</Button>
                <Button aria-label={t('Geser ke bawah', 'Move down')} disabled={index === validQueue.length - 1} onClick={() => reorder(item.id, validQueue[index + 1].id)}>↓</Button>
                <Button aria-label={t('Keluarkan dari antrean', 'Remove from queue')} onClick={() => setQueue(queue.filter((entry) => entry.id !== item.id))}><X size={16}/></Button>
              </div>
            </div>
            <div className="smail-fields">
              {mode !== 'sender' && <NumberField label={t('Salinan penerima', 'Recipient copies')} value={item.copies ?? settings.copies}
                min={mode === 'independent' ? 0 : 1} max={5000} step={1} onChange={(copies) => updateRow(item.id, { copies })}/>}
              {(mode === 'independent' || mode === 'sender') && <NumberField label={t('Salinan pengirim', 'Sender copies')} value={item.senderCopies ?? settings.senderCopies}
                min={mode === 'independent' ? 0 : 1} max={5000} step={1} onChange={(senderCopies) => updateRow(item.id, { senderCopies })}/>}
            </div>
            {(item.copies !== undefined || item.senderCopies !== undefined) && <Button onClick={() => updateRow(item.id, { copies: undefined, senderCopies: undefined })}>{t('Ikuti jumlah global', 'Use global quantities')}</Button>}
            {mode !== 'recipient' && <SenderPicker compact addresses={senders} value={item.senderId ?? ''} onChange={(senderId) => updateRow(item.id, { senderId: senderId || undefined })}
              label={t('Pengirim untuk surat ini', 'Sender for this mailing')} empty={t('Ikuti pengirim utama', 'Use main sender')}/>}
          </article>;
        })}
        {validQueue.length > queueLimit && <Button onClick={() => setQueueLimit(queueLimit + 60)}>{t('Tampilkan antrean selanjutnya', 'Show more of the queue')}</Button>}
      </section>
    </div>
    <div>{snapshot && <Suspense fallback={<section className="smail-panel">{t('Memuat pratinjau…', 'Loading preview…')}</section>}>
      <PrintPreview snapshot={snapshot} record={(status, pages) => record(snapshot, status, pages)} onSaveBatch={() => saveBatch(snapshot)}/>
    </Suspense>}</div>
  </div>;
}
