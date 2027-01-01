import { Button, Field, NumberField, Toggle, useMailingText } from './controls';
import type { BillingKind } from '../../../utils/billing/documents';
import {
  billingPacketOrder, billingPaperSizes, defaultBillingPrintSettings, type BillingPrintSettings,
} from '../../../utils/billing/print-settings';

export function BillingPrintOptions({ settings, onChange, kind, labels, disabled }: {
  settings: BillingPrintSettings;
  onChange: (settings: BillingPrintSettings) => void;
  kind: BillingKind;
  labels: Record<BillingKind, string>;
  disabled: boolean;
}) {
  const { t } = useMailingText();
  const placement = settings.placement[kind];
  const update = (change: Partial<BillingPrintSettings>) => onChange({ ...settings, ...change });
  const position = (change: Partial<typeof placement>) =>
    update({ placement: { ...settings.placement, [kind]: { ...placement, ...change } } });
  const moveEarlier = (index: number) => {
    const kinds = [...settings.kinds];
    [kinds[index - 1], kinds[index]] = [kinds[index], kinds[index - 1]];
    update({ kinds });
  };
  const marginFields = [
    ['top', t('Atas', 'Top')], ['right', t('Kanan', 'Right')],
    ['bottom', t('Bawah', 'Bottom')], ['left', t('Kiri', 'Left')],
  ] as const;

  return <details className="smail-details">
    <summary>{t('Atur layout cetak dan PDF', 'Set print and PDF layout')}</summary>
    <fieldset disabled={disabled} className="smail-stack">
      <div className="smail-fields">
        <Field label={t('Ukuran kertas PDF', 'PDF paper size')}>
          <select value={settings.paper} onChange={(event) => {
            const paper = billingPaperSizes.find((entry) => entry === event.target.value);
            if (paper) update({ paper });
          }}>
            {billingPaperSizes.map((paper) => <option key={paper}>{paper}</option>)}
          </select>
        </Field>
        <Field label={t('Orientasi PDF', 'PDF orientation')}>
          <select value={settings.landscape ? 'landscape' : 'portrait'} onChange={(event) => update({ landscape: event.target.value === 'landscape' })}>
            <option value="portrait">{t('Potret', 'Portrait')}</option>
            <option value="landscape">{t('Lanskap', 'Landscape')}</option>
          </select>
        </Field>
        {settings.kinds.length > 1 && <Field label={t('Susunan paket PDF', 'PDF packet grouping')}>
          <select value={settings.grouping} onChange={(event) => update({ grouping: event.target.value === 'kind' ? 'kind' : 'invoice' })}>
            <option value="invoice">{t('Urut per invoice', 'Group by invoice')}</option>
            <option value="kind">{t('Kelompokkan per jenis dokumen', 'Group by document type')}</option>
          </select>
        </Field>}
        <Field label={t('Kwitansi per lembar', 'Receipts per sheet')}>
          <select value={settings.receiptsPerSheet} onChange={(event) => update({ receiptsPerSheet: event.target.value === '2' ? 2 : 1 })}>
            <option value="1">1</option>
            <option value="2">2</option>
          </select>
        </Field>
      </div>
      {settings.receiptsPerSheet === 2 && settings.kinds.length > 1 && settings.kinds.includes('kwitansi') && settings.grouping === 'invoice' && <p className="smail-muted">{t(
        'Untuk memuat dua kwitansi per lembar dalam paket campuran, pilih Kelompokkan per jenis dokumen.',
        'To fit two receipts per sheet in a mixed packet, choose Group by document type.',
      )}</p>}
      <div>
        <h3>{t('Isi dan urutan paket PDF', 'PDF packet contents and order')}</h3>
        <div className="smail-row">
          {billingPacketOrder.map((entry) => <span key={entry}>
            <label className="smail-toggle">
              <input type="checkbox" checked={settings.kinds.includes(entry)}
                disabled={settings.kinds.length === 1 && settings.kinds.includes(entry)}
                onChange={(event) => update({ kinds: event.target.checked ? [...settings.kinds, entry] : settings.kinds.filter((item) => item !== entry) })} />
              {labels[entry]}
            </label>
          </span>)}
        </div>
        <ol className="smail-billing-order">
          {settings.kinds.map((entry, index) => <li key={entry}>
            {labels[entry]}{' '}
            {index > 0 && <Button aria-label={t(`Naikkan urutan ${labels[entry]}`, `Move ${labels[entry]} up`)} onClick={() => moveEarlier(index)}>↑</Button>}
          </li>)}
        </ol>
      </div>
      <details>
        <summary>{t('Margin, posisi, dan skala', 'Margins, position and scale')}</summary>
        <div className="smail-stack">
          <div className="smail-fields">
            {marginFields.map(([side, name]) => <NumberField key={side} label={`Margin ${name.toLowerCase()} (mm)`}
              value={settings.margins[side]} max={side === 'top' || side === 'bottom' ? 25 : 40} step={1}
              onChange={(value) => update({ margins: { ...settings.margins, [side]: value } })} />)}
          </div>
          <h3>{t(`Posisi dan skala ${labels[kind]}`, `${labels[kind]} position and scale`)}</h3>
          <div className="smail-fields">
            <NumberField label={t('Skala dari ukuran pas (%)', 'Scale from fit size (%)')} min={25} max={100} step={1} value={placement.scale} onChange={(scale) => position({ scale })} />
            <Field label={t('Posisi horizontal', 'Horizontal position')}>
              <select value={placement.horizontal} onChange={(event) => {
                const horizontal = event.target.value;
                if (horizontal === 'left' || horizontal === 'center' || horizontal === 'right') position({ horizontal });
              }}>
                <option value="left">{t('Kiri', 'Left')}</option>
                <option value="center">{t('Tengah', 'Center')}</option>
                <option value="right">{t('Kanan', 'Right')}</option>
              </select>
            </Field>
            <Field label={t('Posisi vertikal', 'Vertical position')}>
              <select value={placement.vertical} onChange={(event) => {
                const vertical = event.target.value;
                if (vertical === 'top' || vertical === 'center' || vertical === 'bottom') position({ vertical });
              }}>
                <option value="top">{t('Atas', 'Top')}</option>
                <option value="center">{t('Tengah', 'Center')}</option>
                <option value="bottom">{t('Bawah', 'Bottom')}</option>
              </select>
            </Field>
            {settings.receiptsPerSheet === 2 && <>
              <NumberField label={t('Jarak antarkwitansi (mm)', 'Gap between receipts (mm)')} max={20} step={1} value={settings.receiptGap}
                onChange={(receiptGap) => update({ receiptGap })} />
              <Toggle label={t('Tampilkan garis potong', 'Show cut line')} value={settings.cutLine} onChange={(cutLine) => update({ cutLine })} />
            </>}
          </div>
        </div>
      </details>
      <div className="smail-row"><Button onClick={() => onChange(defaultBillingPrintSettings)}>{t('Reset layout', 'Reset layout')}</Button></div>
    </fieldset>
  </details>;
}
