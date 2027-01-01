import { useState } from 'react';
import type { Address } from '../../../utils/smart-mailing/model';
import { costCenterKey, type CostCenter } from '../../../utils/billing/master';
import { Field, useMailingText } from './controls';

export default function BillingCostCenters({ currentCode, codes, centers, contacts, onSave }: {
  currentCode: string;
  codes: string[];
  centers: Record<string, CostCenter>;
  contacts: Address[];
  onSave: (center: CostCenter) => void;
}) {
  const { t } = useMailingText();
  const initial = centers[costCenterKey(currentCode)];
  const [code, setCode] = useState(currentCode);
  const [issuerId, setIssuerId] = useState(initial?.issuerId ?? '');
  const [collectorId, setCollectorId] = useState(initial?.collectorId ?? '');
  const [term, setTerm] = useState(String(initial?.termDays ?? ''));
  const [bank, setBank] = useState(initial?.bank ?? '');
  const suggestions = [...new Set([...codes, ...Object.values(centers).map((entry) => entry.code)])].filter(Boolean);
  const contactLabel = (entry: Address) =>
    [entry.fields.companyName, entry.fields.branch, entry.fields.pic].filter(Boolean).join(' — ') || entry.fields.address || entry.id;

  return <form className="smail-stack" onSubmit={(event) => {
    event.preventDefault();
    if (code.trim()) onSave({ code: code.trim(), issuerId, collectorId, termDays: term === '' ? null : Number(term), bank: bank.trim() });
  }}>
    <p className="smail-muted">{t(
      'Atur penerbit dan kontak penagihan sekali untuk setiap cost center. Saat cetak massal, setiap invoice memakai pengaturan cost centernya.',
      'Set the issuer and collection contact once per cost center. Each invoice uses its own cost center settings in a batch.',
    )}</p>
    <div className="smail-fields">
      <Field label={t('Kode atau nama cost center', 'Cost center code or name')}>
        <input required maxLength={160} list="billing-center-codes" value={code} onChange={(event) => {
          const next = event.target.value;
          const saved = centers[costCenterKey(next)];
          setCode(next);
          setIssuerId(saved?.issuerId ?? '');
          setCollectorId(saved?.collectorId ?? '');
          setTerm(String(saved?.termDays ?? ''));
          setBank(saved?.bank ?? '');
        }} />
        <datalist id="billing-center-codes">
          {suggestions.map((entry) => <option key={entry} value={entry} />)}
        </datalist>
      </Field>
      <Field label={t('Penerbit untuk cost center', 'Cost center issuer')}>
        <select value={issuerId} onChange={(event) => setIssuerId(event.target.value)}>
          <option value="">{t('Penerbit yang dipilih di Billing', 'Issuer selected in Billing')}</option>
          {contacts.filter((entry) => entry.roles.includes('sender')).map((entry) => <option key={entry.id} value={entry.id}>{contactLabel(entry)}</option>)}
        </select>
      </Field>
      <Field label={t('Kontak penagihan untuk cost center', 'Cost center collection contact')}>
        <select value={collectorId} onChange={(event) => setCollectorId(event.target.value)}>
          <option value="">{t('Kosong', 'None')}</option>
          {contacts.map((entry) => <option key={entry.id} value={entry.id}>{contactLabel(entry)}</option>)}
        </select>
      </Field>
      <Field label={t('Rekening penagihan (opsional)', 'Collection account (optional)')}>
        <input value={bank} maxLength={160} onChange={(event) => setBank(event.target.value)} />
      </Field>
      <Field label={t('Termin (hari), jika jatuh tempo di Excel kosong', 'Payment term (days) when due date is blank in Excel')}>
        <input type="number" min="0" max="365" step="1" value={term} onChange={(event) => setTerm(event.target.value)} />
      </Field>
    </div>
    <div className="smail-row"><button type="submit" className="smail-button">{t('Simpan cost center', 'Save cost center')}</button></div>
  </form>;
}
