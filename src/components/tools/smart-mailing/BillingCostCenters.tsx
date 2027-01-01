import { useId, useMemo, useRef, useState } from 'react';
import { Plus, Search, Trash2 } from 'lucide-react';
import { addressName, costCenterKey, type Address, type AddressFile, type CostCenter } from '../../../utils/smart-mailing/model';
import { billingAddressLine, costCenterProfile, indexBillingClinicNames } from '../../../utils/billing/addresses';
import { validAddressFile } from '../../../utils/smart-mailing/storage';
import { Button, Field, useMailingText } from './controls';

export default function BillingCostCenters({ currentCode, codes, centers, contacts, onSave, onImport, onDelete, onDeleteAll }: {
  currentCode: string;
  codes: string[];
  centers: Record<string, CostCenter>;
  contacts: Address[];
  onSave: (center: CostCenter) => boolean;
  onDelete: (code: string) => boolean;
  onDeleteAll: () => boolean;
  onImport: (file: AddressFile) => boolean;
}) {
  const { t } = useMailingText();
  const initial = centers[costCenterKey(currentCode)];
  const clinicName = useMemo(() => indexBillingClinicNames(contacts), [contacts]);
  const [outletName, setOutletName] = useState(initial?.outletName ?? '');
  const [code, setCode] = useState(currentCode);
  const startEditing = Boolean(currentCode) || !Object.keys(centers).length;
  const [editingKey, setEditingKey] = useState<string | null>(initial ? costCenterKey(initial.code) : startEditing ? '' : null);
  const [query, setQuery] = useState('');
  const [saveError, setSaveError] = useState('');
  const [deleteAll, setDeleteAll] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);
  const editorHeading = useRef<HTMLHeadingElement>(null);
  const deleteDialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const deleteTitleId = useId();
  const [issuerId, setIssuerId] = useState(initial?.issuerId ?? '');
  const [collectorId, setCollectorId] = useState(initial?.collectorId ?? '');
  const [term, setTerm] = useState(String(initial?.termDays ?? ''));
  const [bank, setBank] = useState(initial?.bank ?? '');
  const [signer, setSigner] = useState(initial?.signer ?? '');
  const [jobTitle, setJobTitle] = useState(initial?.role ?? '');
  const [profileCode, setProfileCode] = useState(initial?.profileCode ?? '');
  const [pendingImport, setPendingImport] = useState<AddressFile | null>(null);
  const [reading, setReading] = useState(false);
  const [importError, setImportError] = useState('');
  const savedCenters = Object.values(centers).sort((left, right) => left.code.localeCompare(right.code));
  const profiles = savedCenters.filter((entry) => !entry.profileCode && costCenterKey(entry.code) !== costCenterKey(code));
  const profile = costCenterProfile(centers, { code, issuerId, collectorId, termDays: null, profileCode });
  const issuerAddress = contacts.find((contact) => contact.id === (profile?.issuerId ?? issuerId));
  const collectorAddress = contacts.find((contact) => contact.id === (profile?.collectorId ?? collectorId));
  const hasOutlets = savedCenters.some((entry) => entry.profileCode && costCenterKey(entry.profileCode) === costCenterKey(code));
  const saved = editingKey ? centers[editingKey] : undefined;
  const contactsById = new Map(contacts.map((contact) => [contact.id, contact]));
  const searchKey = costCenterKey(query);
  const matchingCenters = savedCenters.flatMap((entry) => {
    const master = costCenterProfile(centers, entry);
    const localIssuer = contactsById.get(entry.issuerId);
    const issuer = contactsById.get((master ?? entry).issuerId);
    const collector = contactsById.get((master ?? entry).collectorId);
    const title = localIssuer && localIssuer.id !== master?.issuerId ? addressName(localIssuer) : '';
    const subtitle = entry.outletName || (title && title !== entry.code ? title : !master && issuer ? addressName(issuer) : '');
    const match = [entry.code, entry.accountingCode, subtitle, master?.code, issuer && addressName(issuer), collector?.fields.pic]
      .some((field) => field && costCenterKey(field).includes(searchKey));
    return match ? [{ entry, master, subtitle }] : [];
  });
  const outletCount = saved ? savedCenters.filter((entry) =>
    entry.profileCode && costCenterKey(entry.profileCode) === costCenterKey(saved.code)).length : 0;
  const suggestions = [...new Set(codes)].filter((entry) => entry && !centers[costCenterKey(entry)]);
  const contactLabel = (entry: Address) =>
    [entry.fields.companyName, entry.fields.branch, entry.fields.pic].filter(Boolean).join(' — ') || entry.fields.address || entry.id;

  function selectCode(next: string) {
    const saved = centers[costCenterKey(next)];
    setEditingKey(saved ? costCenterKey(saved.code) : '');
    setCode(next);
    setOutletName(saved?.outletName ?? '');
    setSaveError('');
    setIssuerId(saved?.issuerId ?? '');
    setCollectorId(saved?.collectorId ?? '');
    setTerm(String(saved?.termDays ?? ''));
    setBank(saved?.bank ?? '');
    setSigner(saved?.signer ?? '');
    setJobTitle(saved?.role ?? '');
    setProfileCode(saved?.profileCode ?? '');
    requestAnimationFrame(() => editorHeading.current?.focus());
  }
  function closeEditor() {
    setEditingKey(null);
    setSaveError('');
    searchRef.current?.focus();
  }

  function save() {
    const value = code.trim();
    if (!value) return;
    const key = costCenterKey(value);
    if (!editingKey && (centers[key] || savedCenters.some((entry) => entry.accountingCode && costCenterKey(entry.accountingCode) === key))) {
      setSaveError(t('Kode ini sudah tersimpan. Pilih dari daftar untuk mengedit.', 'This code already exists. Select it in the list to edit it.'));
      return;
    }
    if (onSave({
      code: value, issuerId, collectorId, outletName: outletName.trim(), termDays: term === '' ? null : Number(term),
      bank: bank.trim(), signer: signer.trim(), role: jobTitle.trim(), profileCode: profileCode || undefined,
    })) {
      setEditingKey(key);
      setSaveError('');
    }
  }

  function confirmDelete(all: boolean) {
    setDeleteAll(all);
    requestAnimationFrame(() => deleteDialog.current?.showModal());
  }

  function remove() {
    if (!(deleteAll ? onDeleteAll() : saved && onDelete(saved.code))) return;
    deleteDialog.current?.close();
    closeEditor();
  }

  async function readImport(file: File) {
    setPendingImport(null);
    setImportError('');
    setReading(true);
    try {
      if (file.size > 20 * 1024 * 1024) throw new Error(t('File melebihi batas 20 MB.', 'The file exceeds 20 MB.'));
      const value: unknown = JSON.parse(await file.text());
      if (!validAddressFile(value)) throw new Error(t('Pilih file JSON Buku Alamat Smart Mailing.', 'Choose a Smart Mailing Address Book JSON file.'));
      if (!value.addresses.some((address) => address.roles.includes('sender'))) {
        throw new Error(t('File ini tidak berisi alamat Pengirim.', 'This file contains no sender addresses.'));
      }
      setPendingImport(value);
    } catch (error) {
      setImportError(error instanceof SyntaxError
        ? t('File JSON tidak bisa dibaca.', 'The JSON file could not be read.')
        : error instanceof Error ? error.message : String(error));
    } finally {
      setReading(false);
    }
  }

  return <div className="smail-stack smail-centers">
    <div className="smail-row smail-split smail-center-toolbar">
      <h2>{t('Cost center tersimpan', 'Saved cost centers')} <small>({savedCenters.length})</small></h2>
      <div className="smail-row">
        <Button className="smail-primary" onClick={() => selectCode('')}>
          <Plus size={16} aria-hidden="true" />{t('Tambah cost center', 'Add cost center')}
        </Button>
        {!!savedCenters.length && <Button className="smail-danger" onClick={() => confirmDelete(true)}>
          {t('Hapus semua', 'Delete all')}
        </Button>}
      </div>
    </div>
    <details className="smail-center-import">
      <summary>{t('Impor cost center dari JSON', 'Import cost centers from JSON')}</summary>
      <div className="smail-stack">
        <p className="smail-muted">{t(
          'Gunakan JSON alamat klinik. Pengirim ditautkan sebagai penerbit berdasarkan kode klinik, atau nama klinik jika kodenya kosong.',
          'Use a clinic address JSON file. Senders are linked as issuers by clinic code, or by clinic name when the code is blank.',
        )}</p>
        <Field label={t('File JSON cost center', 'Cost center JSON file')}>
          <input type="file" accept=".json,application/json" disabled={reading} onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = '';
            if (file) void readImport(file);
          }} />
        </Field>
        {importError && <p className="smail-issue" role="alert">{importError}</p>}
        {pendingImport && <div className="smail-row">
          {pendingImport.billingProfile ? <span>{t(
            `${pendingImport.billingProfile.outletCodes.length} outlet akan memakai penerbit, piutang, rekening, dan BM dari master ${pendingImport.billingProfile.code}.`,
            `${pendingImport.billingProfile.outletCodes.length} outlets will use the issuer, collection contact, bank account and manager from ${pendingImport.billingProfile.code}.`,
          )}</span> : <span>{pendingImport.addresses.filter((entry) => entry.roles.includes('sender')).length} {t('alamat pengirim dalam file', 'sender addresses in the file')}</span>}
          <Button className="smail-primary" onClick={() => {
            if (onImport(pendingImport)) setPendingImport(null);
          }}>{t('Terapkan impor cost center', 'Apply cost center import')}</Button>
          <Button onClick={() => setPendingImport(null)}>{t('Batal', 'Cancel')}</Button>
        </div>}
      </div>
    </details>
    <div className="smail-center-workspace">
      <div className="smail-center-directory">
        <label className="smail-center-search">
          <Search size={16} aria-hidden="true" />
          <input ref={searchRef} type="search" value={query} onChange={(event) => setQuery(event.target.value)}
            aria-label={t('Cari cost center', 'Search cost centers')}
            placeholder={t('Cari kode, outlet, atau UB', 'Search by code, outlet, or business unit')} />
        </label>
        {matchingCenters.length ? <ul className="smail-center-results" aria-label={t('Daftar cost center', 'Cost center list')}>
          {matchingCenters.map(({ entry, master, subtitle }) => <li key={entry.code}>
            <button type="button" className="smail-center-record" aria-label={`Edit ${entry.code}`}
              aria-pressed={editingKey === costCenterKey(entry.code)} onClick={() => selectCode(entry.code)}>
              <strong>{entry.code}</strong>
              {subtitle && <small>{subtitle}</small>}
              {entry.accountingCode && <small>{entry.accountingCode}</small>}
              {master && <small>{t('Master', 'Master')} {master.code}</small>}
            </button>
          </li>)}
        </ul> : <p className="smail-muted smail-center-no-results">
          {savedCenters.length ? t('Tidak ada cost center yang cocok.', 'No matching cost centers.') : t('Belum ada cost center.', 'No cost centers yet.')}
        </p>}
      </div>
      {editingKey === null ? <div className="smail-center-idle">
        <p>{t('Pilih cost center untuk melihat dan mengedit detailnya.', 'Select a cost center to view and edit its details.')}</p>
      </div> : <form className="smail-center-editor" aria-labelledby={titleId} onSubmit={(event) => {
        event.preventDefault();
        save();
      }}>
        <div className="smail-row smail-split smail-center-editor-head">
          <h3 id={titleId} ref={editorHeading} tabIndex={-1}>{saved ? `Edit ${saved.code}` : t('Cost center baru', 'New cost center')}</h3>
          {saved && <Button className="smail-danger" onClick={() => confirmDelete(false)}>
            <Trash2 size={16} aria-hidden="true" />{t('Hapus', 'Delete')}
          </Button>}
        </div>
        <fieldset className="smail-center-fields">
          <legend>{t('Identitas', 'Details')}</legend>
          <Field label={t('Kode atau nama cost center', 'Cost center code or name')}>
            <input required maxLength={160} list="billing-center-codes" value={code} readOnly={Boolean(saved)} onChange={(event) => { setCode(event.target.value); setSaveError(''); }} />
            <datalist id="billing-center-codes">
              {suggestions.map((entry) => <option key={entry} value={entry} />)}
            </datalist>
          </Field>
          <Field label={t('Nama Klinik', 'Clinic name')}>
            <input value={outletName} maxLength={1000} onChange={(event) => setOutletName(event.target.value)}
              placeholder={saved ? clinicName({ ...saved, outletName: '' }) : undefined} />
          </Field>
          {saved?.accountingCode && <Field label={t('Kode Cost Center Odoo', 'Odoo cost center code')}>
            <input value={saved.accountingCode} readOnly />
          </Field>}
          <Field label={t('Master penagihan UB', 'Business unit billing master')}>
            <select value={profileCode} onChange={(event) => setProfileCode(event.target.value)} disabled={hasOutlets}>
              <option value="">{t('Gunakan isian cost center ini', 'Use this cost center’s settings')}</option>
              {profiles.map((entry) => <option key={entry.code} value={entry.code}>{entry.code}</option>)}
            </select>
          </Field>
        </fieldset>
        {profile && <div className="smail-center-linked smail-row smail-split">
          <p>{t(`Data penagihan mengikuti ${profile.code}.`, `Billing details are inherited from ${profile.code}.`)}</p>
          <Button onClick={() => selectCode(profile.code)}>{t('Edit master UB', 'Edit business unit master')}</Button>
        </div>}
        <fieldset className="smail-center-fields">
          <legend>{t('Penerbit dan kontak piutang', 'Issuer and collection contact')}</legend>
          <Field label={t('Penerbit untuk cost center', 'Cost center issuer')}>
            <select value={profile?.issuerId ?? issuerId} disabled={Boolean(profile)} onChange={(event) => setIssuerId(event.target.value)}>
              <option value="">{t('Penerbit yang dipilih di Billing', 'Issuer selected in Billing')}</option>
              {contacts.filter((entry) => entry.roles.includes('sender')).map((entry) => <option key={entry.id} value={entry.id}>{contactLabel(entry)}</option>)}
            </select>
            {issuerAddress && <small>{billingAddressLine(issuerAddress)}</small>}
          </Field>
          <Field label={t('Kontak penagihan untuk cost center', 'Cost center collection contact')}>
            <select value={profile?.collectorId ?? collectorId} disabled={Boolean(profile)} onChange={(event) => setCollectorId(event.target.value)}>
              <option value="">{t('Kosong', 'None')}</option>
              {contacts.map((entry) => <option key={entry.id} value={entry.id}>{contactLabel(entry)}</option>)}
            </select>
            {collectorAddress && <small>{[collectorAddress.fields.phone, collectorAddress.fields.email].filter(Boolean).join(' · ')}</small>}
          </Field>
        </fieldset>
        <fieldset className="smail-center-fields">
          <legend>{t('Pembayaran dan penandatangan', 'Payment and signature')}</legend>
          <Field className="smail-wide" label={t('Rekening penagihan (opsional)', 'Collection account (optional)')}>
            <textarea rows={3} value={profile ? profile.bank ?? '' : bank} disabled={Boolean(profile)} maxLength={160} onChange={(event) => setBank(event.target.value)} />
          </Field>
          <Field label={t('Nama BM / penandatangan', 'Business manager / signer')}>
            <input value={profile ? profile.signer ?? '' : signer} disabled={Boolean(profile)} maxLength={160} onChange={(event) => setSigner(event.target.value)} />
          </Field>
          <Field label={t('Jabatan BM / penandatangan', 'Business manager / signer title')}>
            <input value={profile ? profile.role ?? '' : jobTitle} disabled={Boolean(profile)} maxLength={160} onChange={(event) => setJobTitle(event.target.value)} />
          </Field>
          <Field label={t('Termin (hari)', 'Payment term (days)')}>
            <input type="number" min="0" max="365" step="1" value={term} onChange={(event) => setTerm(event.target.value)} />
            <small>{t('Dipakai jika jatuh tempo di Excel kosong.', 'Used when Excel has no due date.')}</small>
          </Field>
        </fieldset>
        {saveError && <p className="smail-issue" role="alert">{saveError}</p>}
        <div className="smail-row smail-center-editor-actions">
          <button type="submit" className="smail-button smail-primary">{t('Simpan cost center', 'Save cost center')}</button>
          <Button onClick={closeEditor}>{t('Tutup', 'Close')}</Button>
        </div>
      </form>}
    </div>
    <dialog ref={deleteDialog} className="smail-center-dialog" aria-labelledby={deleteTitleId}>
      {(deleteAll || saved) && <div className="smail-stack">
        <h3 id={deleteTitleId}>{deleteAll ? t('Hapus semua cost center?', 'Delete all cost centers?')
          : t(`Hapus ${saved?.code}?`, `Delete ${saved?.code}?`)}</h3>
        <p>{deleteAll ? t(
          `Semua ${savedCenters.length} cost center, termasuk master UB dan pengaturan penagihannya, akan dihapus. Alamat dan kontak tetap tersimpan di Buku Alamat.`,
          `All ${savedCenters.length} cost centers, including business unit masters and their billing settings, will be deleted. Address Book contacts will be kept.`,
        ) : outletCount ? t(
          `${outletCount} outlet akan memakai salinan pengaturan penagihan saat ini. Tautan ke master akan dilepas.`,
          `${outletCount} outlets will keep a copy of their current billing settings and will be unlinked from this master.`,
        ) : t('Cost center ini akan dihapus. Alamat penerbit dan kontak tetap tersimpan di Buku Alamat.',
          'This cost center will be deleted. Its issuer and collection contacts will remain in the Address Book.')}</p>
        <div className="smail-row smail-center-dialog-actions">
          <Button autoFocus onClick={() => deleteDialog.current?.close()}>{t('Batal', 'Cancel')}</Button>
          <Button className="smail-center-delete" onClick={remove}>{deleteAll ? t('Hapus semua cost center', 'Delete all cost centers') : t('Hapus cost center', 'Delete cost center')}</Button>
        </div>
      </div>}
    </dialog>
  </div>;
}
