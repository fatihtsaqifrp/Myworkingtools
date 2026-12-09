import { useState } from 'react';
import { DEFAULT_PAPER, PAPER_SIZES, type MailingState, type Paper } from '../../../utils/smart-mailing/model';
import { Button, Field, NumberField, Toggle, issueText, useMailingText, type ReportError, type Update } from './controls';

export function PaperControls({ paper, onChange, compact = false }: { paper: Paper; onChange: (paper: Paper) => void; compact?: boolean }) {
  const { t } = useMailingText();
  const patch = (value: Partial<Paper>) => onChange({ ...paper, ...value });
  const labels: [string, keyof Pick<Paper, 'slotWidth' | 'slotHeight' | 'gapX' | 'gapY' | 'columns' | 'rows' | 'startColumn' | 'startRow' | 'offsetX' | 'offsetY'>, number, number, number][] = [
    [t('Lebar slot (0 = otomatis)', 'Slot width (0 = auto)'), 'slotWidth', 0, 1500, 0.1],
    [t('Tinggi slot (0 = otomatis)', 'Slot height (0 = auto)'), 'slotHeight', 0, 1500, 0.1],
    [t('Jarak horizontal', 'Horizontal gap'), 'gapX', 0, 500, 0.1], [t('Jarak vertikal', 'Vertical gap'), 'gapY', 0, 500, 0.1],
    [t('Kolom (0 = otomatis)', 'Columns (0 = auto)'), 'columns', 0, 100, 1], [t('Baris (0 = otomatis)', 'Rows (0 = auto)'), 'rows', 0, 100, 1],
    [t('Mulai kolom', 'Start column'), 'startColumn', 1, 100, 1], [t('Mulai baris', 'Start row'), 'startRow', 1, 100, 1],
    [t('Offset printer X', 'Printer offset X'), 'offsetX', -500, 500, 0.1], [t('Offset printer Y', 'Printer offset Y'), 'offsetY', -500, 500, 0.1],
  ];
  return <div className="smail-stack">
    <div className="smail-fields">
      <Field label={t('Ukuran kertas', 'Paper size')}><select value={paper.size} onChange={(event) => {
        const size = event.target.value;
        const value = PAPER_SIZES[size];
        patch(value ? { size, width: value[0], height: value[1] } : { size });
      }}>
        {Object.keys(PAPER_SIZES).map((size) => <option key={size}>{size}</option>)}<option value="Custom">{t('Kustom', 'Custom')}</option>
      </select></Field>
      <Field label={t('Orientasi', 'Orientation')}><select value={String(paper.landscape)} onChange={(event) => patch({ landscape: event.target.value === 'true' })}>
        <option value="false">Portrait</option><option value="true">Landscape</option>
      </select></Field>
      {paper.size === 'Custom' && <>
        <NumberField label={t('Lebar kertas (mm)', 'Paper width (mm)')} value={paper.width} min={1} onChange={(width) => patch({ width })}/>
        <NumberField label={t('Tinggi kertas (mm)', 'Paper height (mm)')} value={paper.height} min={1} onChange={(height) => patch({ height })}/>
      </>}
    </div>
    {!compact && <>
      <div className="smail-fields">
        {[t('Margin atas', 'Top margin'), t('Margin kanan', 'Right margin'), t('Margin bawah', 'Bottom margin'), t('Margin kiri', 'Left margin')].map((label, index) => <NumberField key={label} label={label + ' (mm)'} value={paper.margins[index]} max={500} onChange={(value) => {
          const margins = [...paper.margins] as Paper['margins'];
          margins[index] = value;
          patch({ margins });
        }}/>)}
        {labels.map(([label, key, min, max, step]) => <NumberField key={key} label={label + (step === 1 ? '' : ' (mm)')} value={paper[key]} min={min} max={max} step={step}
          onChange={(value) => patch({ [key]: value })}/>)}
        <Field label={t('Urutan isi slot', 'Slot fill order')}><select value={paper.order} onChange={(event) => patch({ order: event.target.value as Paper['order'] })}>
          <option value="rows">{t('Baris dahulu', 'Row first')}</option><option value="columns">{t('Kolom dahulu', 'Column first')}</option>
        </select></Field>
        <Field label={t('Balik kertas duplex', 'Duplex flip')}><select value={paper.duplex} onChange={(event) => patch({ duplex: event.target.value as Paper['duplex'] })}>
          <option value="long">{t('Sisi panjang', 'Long edge')}</option><option value="short">{t('Sisi pendek', 'Short edge')}</option>
          <option value="manual-long">{t('Manual, sisi panjang', 'Manual, long edge')}</option><option value="manual-short">{t('Manual, sisi pendek', 'Manual, short edge')}</option>
        </select></Field>
      </div>
      <div className="smail-row">
        <Toggle label={t('Garis potong', 'Cut marks')} value={paper.cutMarks} onChange={(cutMarks) => patch({ cutMarks })}/>
        <Toggle label={t('Border kotak alamat', 'Address box borders')} value={paper.borders} onChange={(borders) => patch({ borders })}/>
      </div>
    </>}
  </div>;
}

export default function SettingsPanel({ state, update, error }: { state: MailingState; update: Update; error: ReportError }) {
  const { en, t } = useMailingText();
  const [paperName, setPaperName] = useState('');
  const [printerName, setPrinterName] = useState('');
  const paper = state.settings.paper;
  const change = (next: Paper) => update((current) => ({ ...current, settings: { ...current.settings, paper: next } }));
  async function calibration() {
    try {
      const [{ calibrationPdf }, { downloadFile }] = await Promise.all([
        import('../../../utils/smart-mailing/pdf'), import('../../../utils/smart-mailing/download'),
      ]);
      const bytes = await calibrationPdf(paper, en);
      downloadFile('smart-mailing-calibration.pdf', bytes.buffer as ArrayBuffer, 'application/pdf');
    } catch (cause) { error(issueText(cause instanceof Error ? cause.message : String(cause), en)); }
  }
  return <div className="smail-stack">
    <section className="smail-panel smail-stack">
      <h2>{t('Kertas dan tata letak', 'Paper and layout')}</h2>
      <PaperControls paper={paper} onChange={change}/>
      <div className="smail-row">
        <Button onClick={() => change({ ...DEFAULT_PAPER })}>{t('Reset kertas', 'Reset paper settings')}</Button>
        <Button onClick={() => void calibration()}>{t('Unduh lembar kalibrasi', 'Download calibration sheet')}</Button>
      </div>
      <small>{t('Pilih ukuran kertas yang sama di driver printer, lalu gunakan Actual Size / 100%. Ukur garis pada lembar kalibrasi dan koreksi offset X/Y jika diperlukan.', 'Choose the same paper size in the printer driver and use Actual Size / 100%. Measure the calibration line and adjust X/Y offsets if needed.')}</small>
    </section>
    <section className="smail-panel smail-stack">
      <h2>{t('Preset kertas', 'Paper presets')}</h2>
      <div className="smail-row smail-bottom">
        <Field label={t('Nama preset kertas', 'Paper preset name')}><input value={paperName} maxLength={500} onChange={(event) => setPaperName(event.target.value)}/></Field>
        <Button disabled={!paperName.trim()} onClick={() => {
          const name = paperName.trim();
          if (update((current) => ({ ...current, paperPresets: [...current.paperPresets.filter((preset) => preset.name !== name), { name, paper }] }))) setPaperName('');
        }}>{t('Simpan preset kertas', 'Save paper preset')}</Button>
      </div>
      {state.paperPresets.map((preset) => <div className="smail-list-row" key={preset.name}><strong className="smail-list-content">{preset.name}</strong>
        <Button onClick={() => change(preset.paper)}>{t('Gunakan', 'Use')}</Button>
        <Button onClick={() => update((current) => ({ ...current, paperPresets: current.paperPresets.filter((entry) => entry.name !== preset.name) }))}>{t('Hapus', 'Delete')}</Button>
      </div>)}
    </section>
    <section className="smail-panel smail-stack">
      <h2>{t('Preset kalibrasi printer', 'Printer calibration presets')}</h2>
      <div className="smail-row smail-bottom">
        <Field label={t('Nama printer', 'Printer name')}><input value={printerName} maxLength={500} onChange={(event) => setPrinterName(event.target.value)}/></Field>
        <Button disabled={!printerName.trim()} onClick={() => {
          const name = printerName.trim();
          if (update((current) => ({ ...current, printerPresets: [...current.printerPresets.filter((preset) => preset.name !== name), { name, x: paper.offsetX, y: paper.offsetY }] }))) setPrinterName('');
        }}>{t('Simpan offset printer', 'Save printer offset')}</Button>
      </div>
      {state.printerPresets.map((preset) => <div className="smail-list-row" key={preset.name}><strong className="smail-list-content">{preset.name} · X {preset.x} mm · Y {preset.y} mm</strong>
        <Button onClick={() => change({ ...paper, offsetX: preset.x, offsetY: preset.y })}>{t('Gunakan', 'Use')}</Button>
        <Button onClick={() => update((current) => ({ ...current, printerPresets: current.printerPresets.filter((entry) => entry.name !== preset.name) }))}>{t('Hapus', 'Delete')}</Button>
      </div>)}
    </section>
  </div>;
}
