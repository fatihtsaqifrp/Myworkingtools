import { FONTS, type AssetMetadata, type Typography } from '../../../utils/smart-mailing/model';
import { Button, Field, NumberField, Toggle, useMailingText } from './controls';

export default function TypographyPanel({ style, inherited, onChange, assets, global = false }: {
  style: Partial<Typography>; inherited: Typography; onChange: (style: Partial<Typography>) => void; assets: AssetMetadata[]; global?: boolean;
}) {
  const { t } = useMailingText();
  const effective = { ...inherited, ...style };
  const patch = (value: Partial<Typography>) => onChange({ ...style, ...value });
  const builtin = (FONTS as readonly string[]).includes(effective.family);
  const exists = builtin || assets.some((asset) => 'asset:' + asset.id === effective.family);
  return <div className="smail-stack">
    <div className="smail-fields">
      <Field label={t('Keluarga font', 'Font family')}><select value={effective.family} onChange={(event) => patch({ family: event.target.value })}>
        {!exists && <option value={effective.family}>{effective.family} ({t('tidak tersedia', 'unavailable')})</option>}
        {FONTS.map((family) => <option key={family}>{family}</option>)}
        {assets.filter((asset) => asset.format === 'ttf' || asset.format === 'otf').map((asset) => <option key={asset.id} value={'asset:' + asset.id}>{asset.name}</option>)}
      </select></Field>
      <NumberField label={t('Ukuran (pt)', 'Size (pt)')} value={effective.size} min={6} max={72} onChange={(size) => patch({ size })}/>
      <Field label={t('Warna teks', 'Text color')}><input type="color" value={effective.color} onChange={(event) => patch({ color: event.target.value })}/></Field>
      <NumberField label={t('Tinggi baris', 'Line height')} value={effective.lineHeight} min={0.5} max={4} step={0.05} onChange={(lineHeight) => patch({ lineHeight })}/>
      <NumberField label={t('Jarak huruf (pt)', 'Letter spacing (pt)')} value={effective.letterSpacing} min={-2} max={15} onChange={(letterSpacing) => patch({ letterSpacing })}/>
      <NumberField label={t('Jarak paragraf (pt)', 'Paragraph spacing (pt)')} value={effective.paragraphSpacing} max={40} onChange={(paragraphSpacing) => patch({ paragraphSpacing })}/>
      <Field label={t('Perataan horizontal', 'Horizontal alignment')}><select value={effective.align} onChange={(event) => patch({ align: event.target.value as Typography['align'] })}>
        <option value="left">{t('Kiri', 'Left')}</option><option value="center">{t('Tengah', 'Center')}</option><option value="right">{t('Kanan', 'Right')}</option>
      </select></Field>
      <Field label={t('Kapitalisasi', 'Capitalization')}><select value={effective.casing} onChange={(event) => patch({ casing: event.target.value as Typography['casing'] })}>
        <option value="original">{t('Sesuai aslinya', 'Original')}</option><option value="upper">{t('Huruf besar', 'Uppercase')}</option><option value="lower">{t('Huruf kecil', 'Lowercase')}</option>
      </select></Field>
    </div>
    <div className="smail-row">
      <Toggle label={t('Tebal (700)', 'Bold (700)')} value={effective.weight === 700} onChange={(value) => patch({ weight: value ? 700 : 400 })}/>
      <Toggle label={t('Miring', 'Italic')} value={effective.italic} onChange={(italic) => patch({ italic })}/>
      <Toggle label={t('Garis bawah', 'Underline')} value={effective.underline} onChange={(underline) => patch({ underline })}/>
      {!global && <Button disabled={!Object.keys(style).length} onClick={() => onChange({})}>{t('Warisi semua gaya', 'Inherit all styles')}</Button>}
    </div>
    <small>{t('Pratinjau PDF menunjukkan font cetak yang dipakai. Font unggahan menggunakan varian yang tertanam di file.', 'The PDF preview shows the actual print font. Uploaded fonts use the face embedded in the file.')}</small>
  </div>;
}
