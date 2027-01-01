import { useState } from 'react';
import { addressName, costCenterKey, type Address, type AddressFile, type CostCenter } from '../../../utils/smart-mailing/model';
import { billingAddressLine, costCenterProfile } from '../../../utils/billing/addresses';
import { validAddressFile } from '../../../utils/smart-mailing/storage';
import { Button, Field, useMailingText } from './controls';

export default function BillingCostCenters({ currentCode, codes, centers, contacts, onSave, onImport }: {
  currentCode: string;
  codes: string[];
  centers: Record<string, CostCenter>;
  contacts: Address[];
  onSave: (center: CostCenter) => void;
  onImport: (file: AddressFile) => boolean;
}) {
  const { t } = useMailingText();
  const initial = centers[costCenterKey(currentCode)];
  const [code, setCode] = useState(currentCode);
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
  const suggestions = [...new Set([...codes, ...savedCenters.map((entry) => entry.code)])].filter(Boolean);
  const contactLabel = (entry: Address) =>
    [entry.fields.companyName, entry.fields.branch, entry.fields.pic].filter(Boolean).join(' — ') || entry.fields.address || entry.id;

  function selectCode(next: string) {
    const saved = centers[costCenterKey(next)];
    setCode(next);
    setIssuerId(saved?.issuerId ?? '');
    setCollectorId(saved?.collectorId ?? '');
    setTerm(String(saved?.termDays ?? ''));
    setBank(saved?.bank ?? '');
    setSigner(saved?.signer ?? '');
    setJobTitle(saved?.role ?? '');
    setProfileCode(saved?.profileCode ?? '');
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

  return <div className="smail-stack">
    <details>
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
    {savedCenters.length > 0 && <>
      <div className="smail-row smail-split">
        <h2>{t('Cost center tersimpan', 'Saved cost centers')}</h2>
        <Button onClick={() => selectCode('')}>{t('Tambah cost center', 'Add cost center')}</Button>
      </div>
      <div className="smail-list smail-picker-results">
        {savedCenters.map((entry) => {
          const master = costCenterProfile(centers, entry);
          const issuer = contacts.find((contact) => contact.id === (master ?? entry).issuerId);
          const collector = contacts.find((contact) => contact.id === (master ?? entry).collectorId);
          return <div key={entry.code} className="smail-list-row">
            <div className="smail-list-content">
              <strong>{entry.code}</strong>
              <small>{[master?.code, issuer && addressName(issuer), collector && contactLabel(collector)].filter(Boolean).join(' · ')}</small>
            </div>
            <Button aria-label={`Edit ${entry.code}`} onClick={() => selectCode(entry.code)}>{t('Edit', 'Edit')}</Button>
          </div>;
        })}
      </div>
    </>}
    <form className="smail-stack" onSubmit={(event) => {
      event.preventDefault();
      if (code.trim()) onSave({
        code: code.trim(), issuerId, collectorId, termDays: term === '' ? null : Number(term),
        bank: bank.trim(), signer: signer.trim(), role: jobTitle.trim(), profileCode: profileCode || undefined,
      });
    }}>
      <p className="smail-muted">{t(
        'Atur penerbit dan kontak penagihan sekali untuk setiap cost center. Saat cetak massal, setiap invoice memakai pengaturan cost centernya.',
        'Set the issuer and collection contact once per cost center. Each invoice uses its own cost center settings in a batch.',
      )}</p>
      <div className="smail-fields">
        <Field label={t('Kode atau nama cost center', 'Cost center code or name')}>
          <input required maxLength={160} list="billing-center-codes" value={code} onChange={(event) => selectCode(event.target.value)} />
          <datalist id="billing-center-codes">
            {suggestions.map((entry) => <option key={entry} value={entry} />)}
          </datalist>
        </Field>
        <Field label={t('Master penagihan UB', 'Business unit billing master')}>
          <select value={profileCode} onChange={(event) => setProfileCode(event.target.value)} disabled={hasOutlets}>
            <option value="">{t('Gunakan isian cost center ini', 'Use this cost center’s settings')}</option>
            {profiles.map((entry) => <option key={entry.code} value={entry.code}>{entry.code}</option>)}
          </select>
        </Field>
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
        <Field label={t('Rekening penagihan (opsional)', 'Collection account (optional)')}>
          <textarea rows={3} value={profile ? profile.bank ?? '' : bank} disabled={Boolean(profile)} maxLength={160} onChange={(event) => setBank(event.target.value)} />
        </Field>
        <Field label={t('Nama BM / penandatangan', 'Business manager / signer')}>
          <input value={profile ? profile.signer ?? '' : signer} disabled={Boolean(profile)} maxLength={160} onChange={(event) => setSigner(event.target.value)} />
        </Field>
        <Field label={t('Jabatan BM / penandatangan', 'Business manager / signer title')}>
          <input value={profile ? profile.role ?? '' : jobTitle} disabled={Boolean(profile)} maxLength={160} onChange={(event) => setJobTitle(event.target.value)} />
        </Field>
        <Field label={t('Termin (hari), jika jatuh tempo di Excel kosong', 'Payment term (days) when due date is blank in Excel')}>
          <input type="number" min="0" max="365" step="1" value={term} onChange={(event) => setTerm(event.target.value)} />
        </Field>
      </div>
      <div className="smail-row">
        <button type="submit" className="smail-button">{t('Simpan cost center', 'Save cost center')}</button>
        {profile && <Button onClick={() => selectCode(profile.code)}>{t('Edit master UB', 'Edit business unit master')}</Button>}
      </div>
    </form>
  </div>;
}
