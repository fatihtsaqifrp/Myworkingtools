import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Sparkles, Star } from 'lucide-react';
import {
  ADDRESS_FIELDS, addressKey, addressName, costCenterKey, id, newAddress,
  type Address, type AddressField, type MailingState, type Role,
} from '../../../utils/smart-mailing/model';
import { indexAddresses, searchAddresses } from '../../../utils/smart-mailing/search';
import { Button, Field, Toggle, fieldName, useDebounced, useMailingText, type Update } from './controls';

import BillingCostCenters from './BillingCostCenters';
import { importCostCenters } from '../../../utils/billing/import-cost-centers';

const AddressFinder = lazy(() => import('./AddressFinder'));
const PAGE_SIZE = 80;

export function AddressEditor({ address, onSave, onCancel }: { address: Address; onSave: (address: Address) => void; onCancel: () => void }) {
  const { en, t } = useMailingText();
  const [draft, setDraft] = useState(address);
  const [error, setError] = useState('');
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    heading.current?.scrollIntoView({ block: 'nearest' });
  }, []);
  const modify = (key: AddressField, value: string) => setDraft((current) => ({
    ...current, fields: { ...current.fields, [key]: value }, embeddedFields: current.embeddedFields?.filter((field) => field !== key),
  }));
  return <form className="smail-panel smail-stack" onSubmit={(event) => {
    event.preventDefault();
    if (!draft.fields.companyName?.trim() || !draft.roles.length) {
      setError(t('Isi nama perusahaan dan pilih minimal satu peran.', 'Enter a company name and choose at least one role.'));
      return;
    }
    onSave({ ...draft, updatedAt: new Date().toISOString() });
  }}>
    <h2 ref={heading} tabIndex={-1} className="smail-address-heading">{t('Detail alamat', 'Address details')}</h2>
    <div className="smail-row">
      {(['recipient', 'sender'] as const).map((role) => <Toggle key={role} label={role === 'sender' ? t('Pengirim', 'Sender') : t('Penerima', 'Recipient')}
        value={draft.roles.includes(role)} onChange={(value) => setDraft({ ...draft, roles: value ? [...draft.roles, role] : draft.roles.filter((item) => item !== role) })}/>)}
      <Toggle label={t('Favorit', 'Favorite')} value={draft.favorite} onChange={(favorite) => setDraft({ ...draft, favorite })}/>
    </div>
    <div className="smail-fields">
      {ADDRESS_FIELDS.map((key) => <Field key={key} label={fieldName(key, en)} className={key === 'address' || key === 'notes' ? 'smail-wide' : ''}>
        {key === 'address' || key === 'notes'
          ? <textarea value={draft.fields[key] ?? ''} rows={key === 'address' ? 4 : 2} maxLength={40_000} onChange={(event) => modify(key, event.target.value)}/>
          : <input required={key === 'companyName'} maxLength={1000} value={draft.fields[key] ?? ''} onChange={(event) => modify(key, event.target.value)}/>}
      </Field>)}
      <Field label={t('Verifikasi', 'Verification')}><select value={draft.verification} onChange={(event) => setDraft({ ...draft, verification: event.target.value as Address['verification'] })}>
        <option value="unverified">{t('Belum diverifikasi', 'Unverified')}</option>
        <option value="review">{t('Perlu ditinjau', 'Needs review')}</option>
        <option value="verified">{t('Diverifikasi pengguna', 'User verified')}</option>
      </select></Field>
    </div>
    <small>{t('Dibuat', 'Created')} {new Date(draft.createdAt).toLocaleDateString(en ? 'en' : 'id-ID')} · {t('Diperbarui', 'Updated')} {new Date(draft.updatedAt).toLocaleDateString(en ? 'en' : 'id-ID')}
      {draft.lastUsedAt && ` · ${t('Terakhir digunakan', 'Last used')} ${new Date(draft.lastUsedAt).toLocaleDateString(en ? 'en' : 'id-ID')}`}</small>
    {!!draft.embeddedFields?.length && <small>{t('Sudah tercantum pada nama atau alamat asli', 'Already included in the original name or address')} · {draft.embeddedFields.map((key) => fieldName(key, en)).join(', ')}</small>}
    {!!draft.sources.length && <details><summary>{t('Sumber dan audit', 'Source and audit')}</summary>
      {draft.sources.map((source, index) => <div className="smail-audit" key={index}>
        {[source.file, source.sheet, source.cells, source.searchedAt?.slice(0, 10)].filter(Boolean).join(' · ')}
        {source.url && <a href={source.url} target="_blank" rel="noreferrer">{t('Buka sumber', 'Open source')}</a>}
        {source.raw && <pre>{source.raw}</pre>}
      </div>)}
    </details>}
    {error && <p role="alert">{error}</p>}
    <div className="smail-row"><button className="smail-button smail-primary">{t('Simpan alamat', 'Save address')}</button><Button onClick={onCancel}>{t('Batal', 'Cancel')}</Button></div>
  </form>;
}

export default function AddressBook({
  state, update, initialQuery = '', initialRole = 'recipient', showFinder = false, onChoose,
  centerCode, centerCodes = [], onReturnToBilling,
}: {
  state: MailingState; update: Update; initialQuery?: string; initialRole?: Role; showFinder?: boolean;
  onChoose: (address: Address, role: Role) => void;
  centerCode?: string; centerCodes?: string[]; onReturnToBilling?: () => void;
}) {
  const { en, t } = useMailingText();
  const [query, setQuery] = useState(initialQuery);
  const [role, setRole] = useState<Role>(initialRole);
  const [showCenters, setShowCenters] = useState(centerCode !== undefined);
  const [filter, setFilter] = useState('all');
  const [category, setCategory] = useState('');
  const [group, setGroup] = useState('');
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState<string[]>([]);
  const [editor, setEditor] = useState<Address | null>(null);
  const [finder, setFinder] = useState(showFinder);
  const [bulkField, setBulkField] = useState<AddressField>('category');
  const [bulkValue, setBulkValue] = useState('');
  const [groupName, setGroupName] = useState('');
  const [message, setMessage] = useState('');
  const debounced = useDebounced(query);
  const indexed = useMemo(() => indexAddresses(state.addresses), [state.addresses]);
  const duplicates = useMemo(() => {
    const byKey = new Map<string, Address[]>();
    for (const address of state.addresses) {
      const key = addressKey(address);
      if (!byKey.has(key)) byKey.set(key, []);
      byKey.get(key)!.push(address);
    }
    return new Map([...byKey.values()].filter((items) => items.length > 1).flatMap((items) => items.map((item) => [item.id, items] as const)));
  }, [state.addresses]);
  const matches = useMemo(() => {
    const groupIds = state.groups.find((entry) => entry.id === group)?.addressIds;
    return searchAddresses(indexed, debounced).filter((address) => address.roles.includes(role)
      && (!category || address.fields.category === category) && (!groupIds || groupIds.includes(address.id))
      && (filter === 'all' || filter === 'favorite' && address.favorite || filter === 'recent' && address.lastUsedAt
        || filter === 'review' && address.verification === 'review' || filter === 'duplicates' && duplicates.has(address.id)));
  }, [indexed, debounced, role, category, group, filter, state.groups, duplicates]);
  const categories = [...new Set(state.addresses.flatMap((address) => address.fields.category ? [address.fields.category] : []))].sort();
  const currentPage = Math.min(page, Math.max(0, Math.ceil(matches.length / PAGE_SIZE) - 1));
  const visible = matches.slice(currentPage * PAGE_SIZE, (currentPage + 1) * PAGE_SIZE);
  const selection = new Set(selected);
  const save = (address: Address) => {
    if (update((current) => {
      const existing = current.addresses.find((entry) => entry.id === address.id);
      return { ...current, addresses: existing ? current.addresses.map((entry) => entry.id === address.id ? { ...address, lastUsedAt: entry.lastUsedAt } : entry) : [...current.addresses, address] };
    })) {
      setEditor(null);
      setMessage(t('Alamat tersimpan.', 'Address saved.'));
    }
  };
  const remove = (ids: string[]) => {
    if (!window.confirm(t(`Hapus ${ids.length} alamat?`, `Delete ${ids.length} addresses?`))) return;
    const toDelete = new Set(ids);
    if (update((current) => ({
      ...current, addresses: current.addresses.filter((address) => !toDelete.has(address.id)),
      groups: current.groups.map((entry) => ({ ...entry, addressIds: entry.addressIds.filter((key) => !toDelete.has(key)) })),
      settings: { ...current.settings, senderId: toDelete.has(current.settings.senderId) ? '' : current.settings.senderId,
        defaultSenderId: toDelete.has(current.settings.defaultSenderId) ? '' : current.settings.defaultSenderId },
    }))) setSelected(selected.filter((key) => !toDelete.has(key)));
  };
  const merge = (address: Address) => {
    const family = duplicates.get(address.id);
    if (!family || !window.confirm(t(`Gabungkan ${family.length} duplikat ke alamat ini? Detail alamat yang dipilih akan dipertahankan.`, `Merge ${family.length} duplicates into this address? This address's details will be kept.`))) return;
    const keys = new Set(family.filter((entry) => entry.id !== address.id).map((entry) => entry.id));
    update((current) => {
      const others = current.addresses.filter((entry) => keys.has(entry.id));
      const merged: Address = {
        ...address, roles: [...new Set([...address.roles, ...others.flatMap((entry) => entry.roles)])],
        sources: [...address.sources, ...others.flatMap((entry) => entry.sources)],
        favorite: [address, ...others].some((entry) => entry.favorite), updatedAt: new Date().toISOString(),
        lastUsedAt: [address, ...others].map((entry) => entry.lastUsedAt).filter(Boolean).sort().at(-1),
      };
      return { ...current, addresses: current.addresses.filter((entry) => !keys.has(entry.id)).map((entry) => entry.id === address.id ? merged : entry),
        groups: current.groups.map((entry) => ({ ...entry, addressIds: [...new Set(entry.addressIds.map((key) => keys.has(key) ? address.id : key))] })),
        costCenters: current.costCenters && Object.fromEntries(Object.entries(current.costCenters).map(([key, center]) => [key, {
          ...center,
          issuerId: keys.has(center.issuerId) ? address.id : center.issuerId,
          collectorId: keys.has(center.collectorId) ? address.id : center.collectorId,
        }])),
        settings: { ...current.settings, senderId: keys.has(current.settings.senderId) ? address.id : current.settings.senderId,
          defaultSenderId: keys.has(current.settings.defaultSenderId) ? address.id : current.settings.defaultSenderId } };
    });
  };

  const sections = <div className="smail-row">
    {(['recipient', 'sender'] as const).map((item) => {
      const active = !showCenters && role === item;
      return <Button aria-pressed={active} className={active ? 'smail-active' : ''} key={item}
        onClick={() => { setShowCenters(false); setRole(item); setSelected([]); setPage(0); setMessage(''); }}>
        {item === 'sender' ? t('Pengirim', 'Senders') : t('Penerima', 'Recipients')}
      </Button>;
    })}
    <Button aria-pressed={showCenters} className={showCenters ? 'smail-active' : ''} onClick={() => { setShowCenters(true); setMessage(''); }}>
      Cost center
    </Button>
  </div>;
  if (showCenters) return <section className="smail-panel smail-stack">
    <div className="smail-row smail-split">
      {sections}
      {onReturnToBilling && <Button onClick={onReturnToBilling}>{t('Kembali ke Billing', 'Back to Billing')}</Button>}
    </div>
    <BillingCostCenters currentCode={centerCode ?? ''} codes={centerCodes} centers={state.costCenters ?? {}} contacts={state.addresses}
      onSave={(center) => {
        const key = costCenterKey(center.code);
        const saved = update((current) => ({
          ...current, costCenters: { ...current.costCenters, [key]: { ...current.costCenters?.[key], ...center } },
        }));
        if (saved) setMessage(t('Master cost center tersimpan.', 'Cost center saved.'));
        return saved;
      }} onDelete={(code) => {
        const deleted = update((current) => {
          const key = costCenterKey(code);
          const costCenters = { ...current.costCenters };
          const master = costCenters[key];
          if (!master) return current;
          for (const [outletKey, outlet] of Object.entries(costCenters)) {
            if (!outlet.profileCode || costCenterKey(outlet.profileCode) !== key) continue;
            costCenters[outletKey] = {
              ...master, code: outlet.code, accountingCode: outlet.accountingCode, outletName: outlet.outletName, profileCode: undefined, termDays: outlet.termDays ?? master.termDays,
            };
          }
          delete costCenters[key];
          return { ...current, costCenters };
        });
        if (deleted) setMessage(t(`Cost center ${code} dihapus.`, `Cost center ${code} deleted.`));
        return deleted;
      }} onDeleteAll={() => {
        const deleted = update((current) => ({ ...current, costCenters: {} }));
        if (deleted) setMessage(t('Semua cost center dihapus.', 'All cost centers deleted.'));
        return deleted;
      }} onImport={(file) => {
        let result = { added: 0, skipped: 0, ambiguous: 0, linked: 0 };
        const saved = update((current) => {
          const next = importCostCenters(current, file);
          result = next;
          return next.state;
        });
        if (saved) {
          const { added, skipped, ambiguous, linked } = result;
          setMessage(file.billingProfile ? t(
            `${file.billingProfile.code} siap. ${linked} outlet baru ditautkan ke master penagihan.`,
            `${file.billingProfile.code} is ready. ${linked} outlets newly linked to the billing master.`,
          ) : t(
            `${added} cost center ditambahkan. ${skipped} sudah ada. ${ambiguous} kode atau alamat ambigu dilewati.`,
            `${added} cost centers added. ${skipped} already existed. ${ambiguous} ambiguous codes or addresses skipped.`,
          ));
        }
        return saved;
      }} />
    {message && <p role="status">{message}</p>}
  </section>;

  return <div className="smail-stack">
    <section className="smail-panel smail-stack">
      <div className="smail-row smail-split">
        {sections}
        <div className="smail-row">
          <Button onClick={() => setFinder(true)}><Sparkles size={15} aria-hidden="true"/>{t('Cari alamat publik dengan Gemini', 'Find public address with Gemini')}</Button>
          <Button className="smail-primary" onClick={() => { setFinder(false); setEditor(newAddress(role)); }}>{t('Tambah alamat', 'Add address')}</Button>
        </div>
      </div>
      {finder && <Suspense fallback={<p>{t('Memuat…', 'Loading…')}</p>}><AddressFinder query={query} role={role} index={indexed}
        onReview={(address) => { setFinder(false); setEditor(address); }} onCancel={() => setFinder(false)}/></Suspense>}
      {editor && <AddressEditor key={editor.id} address={editor} onSave={save} onCancel={() => setEditor(null)}/>}
      <div className="smail-fields">
        <Field label={t('Cari alamat', 'Search addresses')}><input type="search" value={query} onChange={(event) => { setQuery(event.target.value); setPage(0); }}/></Field>
        <Field label={t('Filter', 'Filter')}><select value={filter} onChange={(event) => { setFilter(event.target.value); setPage(0); }}>
          <option value="all">{t('Semua', 'All')}</option><option value="favorite">{t('Favorit', 'Favorites')}</option>
          <option value="recent">{t('Terakhir digunakan', 'Recently used')}</option><option value="review">{t('Perlu ditinjau', 'Needs review')}</option>
          <option value="duplicates">{t('Duplikat', 'Duplicates')}</option>
        </select></Field>
        <Field label={t('Kategori', 'Category')}><select value={category} onChange={(event) => { setCategory(event.target.value); setPage(0); }}>
          <option value="">{t('Semua kategori', 'All categories')}</option>{categories.map((item) => <option key={item}>{item}</option>)}
        </select></Field>
        <Field label={t('Grup tersimpan', 'Saved groups')}><select value={group} onChange={(event) => { setGroup(event.target.value); setPage(0); }}>
          <option value="">{t('Semua grup', 'All groups')}</option>{state.groups.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select></Field>
      </div>
      {group && <Button onClick={() => {
        if (window.confirm(t('Hapus grup ini?', 'Delete this group?')) && update((current) => ({ ...current, groups: current.groups.filter((item) => item.id !== group) }))) setGroup('');
      }}>{t('Hapus grup', 'Delete group')}</Button>}
      <div className="smail-row">
        <Button disabled={!matches.length} onClick={() => setSelected([...new Set([...selected, ...matches.map((entry) => entry.id)])])}>{t('Pilih semua hasil', 'Select all matches')} ({matches.length})</Button>
        {selected.length > 0 && <><Button onClick={() => setSelected([])}>{t('Kosongkan pilihan', 'Clear selection')}</Button>
          <Button className="smail-danger" onClick={() => remove(selected)}>{t('Hapus pilihan', 'Delete selected')} ({selected.length})</Button></>}
      </div>
      {selected.length > 0 && <details>
        <summary>{t('Edit massal dan simpan grup', 'Bulk edit and save group')}</summary>
        <div className="smail-row smail-bottom">
          <Field label={t('Field', 'Field')}><select value={bulkField} onChange={(event) => setBulkField(event.target.value as AddressField)}>
            {ADDRESS_FIELDS.filter((item) => item !== 'companyName').map((item) => <option key={item} value={item}>{fieldName(item, en)}</option>)}
          </select></Field>
          <Field label={t('Nilai baru', 'New value')}><input value={bulkValue} onChange={(event) => setBulkValue(event.target.value)}/></Field>
          <Button onClick={() => {
            if (!window.confirm(t(`Ubah field pada ${selected.length} alamat?`, `Update the field on ${selected.length} addresses?`))) return;
            if (update((current) => ({ ...current, addresses: current.addresses.map((address) => selection.has(address.id)
              ? { ...address, fields: { ...address.fields, [bulkField]: bulkValue }, embeddedFields: address.embeddedFields?.filter((field) => field !== bulkField), updatedAt: new Date().toISOString() } : address) }))) setSelected([]);
          }}>{t('Terapkan', 'Apply')}</Button>
        </div>
        <div className="smail-row smail-bottom">
          <Field label={t('Nama grup', 'Group name')}><input value={groupName} maxLength={500} onChange={(event) => setGroupName(event.target.value)}/></Field>
          <Button disabled={!groupName.trim()} onClick={() => {
            const name = groupName.trim();
            if (update((current) => {
              const existing = current.groups.find((entry) => entry.name.toLowerCase() === name.toLowerCase());
              return { ...current, groups: existing
                ? current.groups.map((entry) => entry.id === existing.id ? { ...entry, addressIds: [...new Set([...entry.addressIds, ...selected])] } : entry)
                : [...current.groups, { id: id(), name, addressIds: selected }] };
            })) { setGroupName(''); setSelected([]); }
          }}>{t('Simpan ke grup', 'Save to group')}</Button>
        </div>
      </details>}
      {visible.length === 0 && <p className="smail-muted">{t('Tidak ada alamat yang cocok.', 'No matching addresses.')}</p>}
      {visible.length > 0 && <div className="smail-list">
        {visible.map((address) => <div className="smail-list-row" key={address.id}>
          <input type="checkbox" aria-label={addressName(address)} checked={selection.has(address.id)} onChange={(event) => setSelected(event.target.checked ? [...selected, address.id] : selected.filter((item) => item !== address.id))}/>
          <div className="smail-list-content"><strong>{addressName(address)}</strong><small>{[address.fields.address, address.fields.city].filter(Boolean).join(' · ')}</small></div>
          <Button aria-pressed={address.favorite} aria-label={t('Favorit', 'Favorite') + ' ' + addressName(address)} onClick={() => update((current) => ({
            ...current, addresses: current.addresses.map((entry) => entry.id === address.id ? { ...entry, favorite: !entry.favorite, updatedAt: new Date().toISOString() } : entry),
          }))}><Star size={15} fill={address.favorite ? 'currentColor' : 'none'}/></Button>
          <Button onClick={() => { setFinder(false); setEditor(address); }}>{t('Edit', 'Edit')}</Button>
          <details className="smail-actions"><summary>{t('Lainnya', 'More')}</summary>
            <div className="smail-row">
              <Button onClick={() => onChoose(address, role)}>{t('Pilih untuk cetak', 'Choose for print')}</Button>
              <Button onClick={() => {
                const now = new Date().toISOString();
                setEditor({ ...address, id: id(), createdAt: now, updatedAt: now, lastUsedAt: undefined });
              }}>{t('Duplikat', 'Duplicate')}</Button>
              {role === 'sender' && <Button disabled={state.settings.defaultSenderId === address.id} onClick={() => update((current) => ({
                ...current, settings: { ...current.settings, defaultSenderId: address.id, senderId: address.id },
              }))}>{t('Jadikan pengirim default', 'Set as default sender')}</Button>}
              {duplicates.has(address.id) && <Button onClick={() => merge(address)}>{t('Gabungkan duplikat', 'Merge duplicates')}</Button>}
              <Button className="smail-danger" onClick={() => remove([address.id])}>{t('Hapus', 'Delete')}</Button>
            </div>
          </details>
        </div>)}
      </div>}
      {matches.length > PAGE_SIZE && <div className="smail-row smail-centered">
        <Button disabled={!currentPage} onClick={() => setPage(currentPage - 1)}>{t('Sebelumnya', 'Previous')}</Button>
        <span>{currentPage + 1} / {Math.ceil(matches.length / PAGE_SIZE)}</span>
        <Button disabled={(currentPage + 1) * PAGE_SIZE >= matches.length} onClick={() => setPage(currentPage + 1)}>{t('Berikutnya', 'Next')}</Button>
      </div>}
      {message && <p role="status">{message}</p>}
    </section>
  </div>;
}
