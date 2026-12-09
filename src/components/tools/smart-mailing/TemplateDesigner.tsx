import { useState } from 'react';
import { ELEMENT_KINDS, binding, element, id, presets, verticalLogoTemplate, ADDRESS_FIELDS, type AssetMetadata, type Binding, type ElementKind, type LabelElement, type MailingState, type Template } from '../../../utils/smart-mailing/model';
import { validTemplate } from '../../../utils/smart-mailing/storage';
import { readAssets, removeAssets, storeAssets, type AssetStore } from '../../../utils/smart-mailing/assets';
import { exportTemplateFile, importTemplateFile, MAX_TEMPLATE_FILE_BYTES, referencedTemplateAssets } from '../../../utils/smart-mailing/template-file';
import { downloadFile } from '../../../utils/smart-mailing/download';
import { Button, Field, NumberField, Toggle, fieldName, modes, useMailingText, type ReportError, type Update } from './controls';
import TypographyPanel from './TypographyPanel';
import TemplateCanvas from './TemplateCanvas';

async function checkAssets(assets: AssetStore) {
  if (!Object.keys(assets).length) return;
  const { PDFDocument } = await import('pdf-lib');
  const doc = await PDFDocument.create();
  let fontkitRegistered = false;
  for (const { metadata, bytes } of Object.values(assets)) {
    if (metadata.format === 'png') await doc.embedPng(bytes);
    else if (metadata.format === 'jpg') await doc.embedJpg(bytes);
    else {
      if (!fontkitRegistered) {
        doc.registerFontkit((await import('@pdf-lib/fontkit')).default);
        fontkitRegistered = true;
      }
      const font = await doc.embedFont(bytes);
      if (!font.getCharacterSet().length) throw new Error('The font has no characters.');
    }
  }
}

function Bindings({ selected, template, assets, onChange }: {
  selected: LabelElement; template: Template; assets: AssetMetadata[]; onChange: (bindings: Binding[]) => void;
}) {
  const { en, t } = useMailingText();
  const [active, setActive] = useState(selected.bindings[0]?.id ?? '');
  const line = selected.bindings.find((entry) => entry.id === active);
  const patch = (value: Partial<Binding>) => onChange(selected.bindings.map((entry) => entry.id === active ? { ...entry, ...value } : entry));
  const [field, setField] = useState('recipient.companyName');
  const fields = ['recipient', 'sender'].flatMap((role) => [
    { value: role + '.heading', label: `${role === 'recipient' ? t('Penerima', 'Recipient') : t('Pengirim', 'Sender')} · ${t('Judul', 'Heading')}` },
    ...ADDRESS_FIELDS.map((name) => ({ value: role + '.' + name, label: `${role === 'recipient' ? t('Penerima', 'Recipient') : t('Pengirim', 'Sender')} · ${fieldName(name, en)}` })),
  ]).concat([{ value: 'date', label: t('Tanggal', 'Date') }, { value: 'number', label: t('Nomor urut', 'Sequence number') }]);
  const move = (offset: number) => {
    const ordered = [...selected.bindings];
    const index = ordered.findIndex((entry) => entry.id === active);
    const target = index + offset;
    if (index < 0 || target < 0 || target >= ordered.length) return;
    [ordered[index], ordered[target]] = [ordered[target], ordered[index]];
    onChange(ordered);
  };
  return <div className="smail-stack">
    <div className="smail-row smail-bottom">
      <Field label={t('Baris dinamis', 'Dynamic row')}><select value={line?.id ?? ''} onChange={(event) => setActive(event.target.value)}>
        <option value="">{t('Pilih baris', 'Choose a row')}</option>
        {selected.bindings.map((entry, index) => <option key={entry.id} value={entry.id}>
          {index + 1}. {(fields.find(({ value }) => entry.text.trim() === '{{' + value + '}}')?.label ?? entry.text.slice(0, 65)) || t('Teks kustom', 'Custom text')}
        </option>)}
      </select></Field>
      <Button disabled={selected.bindings.length >= 100} onClick={() => {
        const next = binding(''); onChange([...selected.bindings, next]); setActive(next.id);
      }}>{t('Tambah baris', 'Add row')}</Button>
      <Button disabled={!line} aria-label={t('Naikkan baris', 'Move row up')} onClick={() => move(-1)}>↑</Button>
      <Button disabled={!line} aria-label={t('Turunkan baris', 'Move row down')} onClick={() => move(1)}>↓</Button>
    </div>
    {line && <>
      <Field label={t('Teks atau variabel', 'Text or variables')}><textarea rows={2} maxLength={40_000} value={line.text} onChange={(event) => patch({ text: event.target.value })}/></Field>
      <div className="smail-row smail-bottom">
        <Field label={t('Pilih field', 'Field picker')}><select value={field} onChange={(event) => setField(event.target.value)}>
          {fields.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
        </select></Field>
        <Button onClick={() => patch({ text: line.text + '{{' + field + '}}' })}>{t('Sisipkan variabel', 'Insert variable')}</Button>
      </div>
      <div className="smail-fields">
        <Field label={t('Awalan', 'Prefix')}><input value={line.prefix} onChange={(event) => patch({ prefix: event.target.value })}/></Field>
        <Field label={t('Akhiran', 'Suffix')}><input value={line.suffix} onChange={(event) => patch({ suffix: event.target.value })}/></Field>
        <Field label={t('Pengganti jika kosong', 'Value when empty')}><input value={line.fallback} onChange={(event) => patch({ fallback: event.target.value })}/></Field>
      </div>
      <div className="smail-row">
        <Toggle label={t('Tampilkan jika terisi', 'Show when populated')} value={line.visible} onChange={(visible) => patch({ visible })}/>
        <Toggle label={t('Pertahankan baris asli', 'Keep original line breaks')} value={line.preserveLines !== false} onChange={(preserveLines) => patch({ preserveLines })}/>
        <Button className="smail-danger" onClick={() => {
          const next = selected.bindings.filter((entry) => entry.id !== active);
          onChange(next); setActive(next[0]?.id ?? '');
        }}>{t('Hapus baris', 'Delete row')}</Button>
      </div>
      <TypographyPanel style={line.style} inherited={{ ...template.style, ...selected.style }} assets={assets} onChange={(style) => patch({ style })}/>
    </>}
  </div>;
}

export default function TemplateDesigner({ state, update, error }: { state: MailingState; update: Update; error: ReportError }) {
  const { t, en } = useMailingText();
  const [templateId, setTemplateId] = useState(state.settings.templateId);
  const template = state.templates.find((entry) => entry.id === templateId) ?? state.templates[0];
  const [selected, setSelected] = useState<string[]>([]);
  const [kind, setKind] = useState<ElementKind>('recipient');
  const [past, setPast] = useState<Template[]>([]);
  const [future, setFuture] = useState<Template[]>([]);
  const [uploading, setUploading] = useState(false);
  const [transferring, setTransferring] = useState(false);
  const active = template?.elements.find((entry) => entry.id === selected.at(-1));
  const labels = [
    t('Kotak penerima', 'Recipient box'), t('Kotak pengirim', 'Sender box'), t('Teks kustom', 'Custom text'),
    t('Logo', 'Logo'), t('Garis', 'Line'), t('Persegi', 'Rectangle'), t('Garis potong', 'Cut line'),
    t('Nomor urut', 'Sequence number'), t('Tanggal', 'Date'), t('Field dinamis', 'Dynamic field'),
  ];
  const label = (value: ElementKind) => labels[ELEMENT_KINDS.indexOf(value)];
  const save = (next: Template) => update((current) => ({
    ...current, templates: current.templates.map((entry) => entry.id === next.id ? next : entry),
  }));
  function commit(next: Template) {
    if (!template || !validTemplate(next)) return;
    if (save(next)) { setPast([...past.slice(-39), template]); setFuture([]); }
  }
  function choose(key: string) { setTemplateId(key); setSelected([]); setPast([]); setFuture([]); }
  function add(next: Template, assets: AssetStore = {}) {
    const files = Object.values(assets).map(({ metadata }) => metadata);
    if (!update((current) => ({ ...current, templates: [...current.templates, next], assets: [...current.assets, ...files] }))) return false;
    choose(next.id);
    const logo = next.elements.find((item) => item.kind === 'logo');
    if (logo) setSelected([logo.id]);
    return true;
  }
  async function exportTemplate(next: Template) {
    setTransferring(true);
    try {
      const { fonts, logos } = referencedTemplateAssets(next);
      const file = exportTemplateFile(next, fonts.size || logos.size ? await readAssets() : {});
      const json = new Blob([JSON.stringify(file, null, 2)], { type: 'application/json' });
      if (json.size > MAX_TEMPLATE_FILE_BYTES) throw new Error(t('File template melebihi 20 MB.', 'The template file exceeds 20 MB.'));
      downloadFile('smart-mailing-template.json', json, 'application/json');
    } catch (cause) { error(cause instanceof Error ? cause.message : String(cause)); }
    finally { setTransferring(false); }
  }
  async function importTemplate(file: File) {
    setTransferring(true);
    try {
      if (file.size > MAX_TEMPLATE_FILE_BYTES) throw new Error(t('File template melebihi 20 MB.', 'The template file exceeds 20 MB.'));
      const { template, assets } = importTemplateFile(JSON.parse(await file.text()));
      const keys = Object.keys(assets);
      await checkAssets(assets);
      if (keys.length) await storeAssets(assets);
      if (!add(template, assets) && keys.length) await removeAssets(keys);
    } catch (cause) { error(cause instanceof Error ? cause.message : String(cause)); }
    finally { setTransferring(false); }
  }
  const patchElement = (value: Partial<LabelElement>) => {
    if (template && active) commit({ ...template, elements: template.elements.map((entry) => entry.id === active.id ? { ...entry, ...value } : entry) });
  };

  async function attach(file: File) {
    setUploading(true);
    try {
      const extension = /\.(ttf|otf|png|jpe?g)$/i.exec(file.name)?.[1].toLowerCase();
      if (!extension || file.size > 10 * 1024 * 1024) throw new Error(t('Pilih TTF, OTF, PNG, atau JPG hingga 10 MB.', 'Choose TTF, OTF, PNG, or JPG up to 10 MB.'));
      const format = (extension === 'jpeg' ? 'jpg' : extension) as AssetMetadata['format'];
      const bytes = await file.arrayBuffer();
      const metadata = { id: id(), name: file.name.slice(0, 300), format };
      const assets = { [metadata.id]: { metadata, bytes } };
      await checkAssets(assets);
      await storeAssets(assets);
      const linkLogo = template && active?.kind === 'logo' && (format === 'png' || format === 'jpg');
      const linked = (entry: Template) => ({
        ...entry, elements: entry.elements.map((part) => part.id === active?.id ? { ...part, assetId: metadata.id } : part),
      });
      if (!update((current) => ({
        ...current, assets: [...current.assets, metadata],
        templates: linkLogo ? current.templates.map((entry) => entry.id === template.id ? linked(entry) : entry) : current.templates,
      }))) await removeAssets([metadata.id]);
      else if (linkLogo) { setPast([...past.slice(-39), template]); setFuture([]); }
    } catch (cause) { error(cause instanceof Error ? cause.message : String(cause)); }
    finally { setUploading(false); }
  }

  return <div className="smail-stack">
    <section className="smail-panel smail-stack">
      <div className="smail-row smail-bottom">
        <Field label={t('Template', 'Template')}><select value={template?.id ?? ''} onChange={(event) => choose(event.target.value)}>
          {!template && <option value="">{t('Pilih template', 'Choose a template')}</option>}
          {state.templates.map((entry) => <option key={entry.id} value={entry.id}>{entry.name}{entry.id === state.settings.defaultTemplateId ? ' ★' : ''}</option>)}
        </select></Field>
        <Button className="smail-primary" onClick={() => {
          const blank = presets().find((entry) => entry.id === 'blank')!;
          add({ ...blank, id: id(), name: t('Template baru', 'New template') });
        }}>{t('Template baru', 'New template')}</Button>
        <Button onClick={() => add({ ...verticalLogoTemplate(t('Atas Bawah + Logo', 'Vertical with Logo')), id: id() })}>{t('Atas Bawah + Logo', 'Vertical with Logo')}</Button>
        <Button disabled={!template} onClick={() => template && add({ ...structuredClone(template), id: id(), name: `${template.name.slice(0, 470)} (${t('salinan', 'copy')})` })}>{t('Duplikat template', 'Duplicate template')}</Button>
        <Button disabled={!template} onClick={() => template && update((current) => ({
          ...current, settings: { ...current.settings, defaultTemplateId: template.id, templateId: template.id, mode: template.mode },
        }))}>{t('Jadikan default', 'Set as default')}</Button>
      </div>
      <div className="smail-row">
        <Button disabled={!template || transferring || uploading} onClick={() => template && void exportTemplate(template)}>{t('Ekspor template', 'Export template')}</Button>
        <Field label={t('Impor template JSON', 'Import JSON template')}><input type="file" accept=".json" disabled={transferring || uploading} onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = '';
          if (file) void importTemplate(file);
        }}/></Field>
        <Button className="smail-danger" disabled={!template} onClick={() => {
          if (!template || !window.confirm(t('Hapus template ini?', 'Delete this template?'))) return;
          if (update((current) => {
            const templates = current.templates.filter((entry) => entry.id !== template.id);
            const fallback = templates[0];
            return { ...current, templates, settings: { ...current.settings,
              defaultTemplateId: current.settings.defaultTemplateId === template.id ? fallback?.id ?? '' : current.settings.defaultTemplateId,
              templateId: current.settings.templateId === template.id ? fallback?.id ?? '' : current.settings.templateId,
              mode: current.settings.templateId === template.id ? fallback?.mode ?? 'paired' : current.settings.mode,
            } };
          })) choose('');
        }}>{t('Hapus template', 'Delete template')}</Button>
        <Button onClick={() => {
          if (!window.confirm(t('Pulihkan preset bawaan? Template buatan Anda tetap tersedia.', 'Restore the built-in presets? Your custom templates will remain available.'))) return;
          if (update((current) => {
            const starting = presets();
            return { ...current, templates: [...starting, ...current.templates.filter((entry) => !starting.some((preset) => preset.id === entry.id))] };
          })) choose('banking');
        }}>{t('Pulihkan preset', 'Restore presets')}</Button>
      </div>
    </section>
    {template && <div className="smail-designer-grid">
      <section className="smail-panel smail-stack">
        <div className="smail-fields">
          <Field label={t('Nama template', 'Template name')}><input value={template.name} maxLength={500} onChange={(event) => {
            if (event.target.value.trim()) commit({ ...template, name: event.target.value });
          }}/></Field>
          <Field label={t('Mode template', 'Template mode')}><select value={template.mode} onChange={(event) => commit({ ...template, mode: event.target.value as Template['mode'] })}>
            {modes(en).map(({ mode, label: text }) => <option key={mode} value={mode}>{text}</option>)}
          </select></Field>
          <NumberField label={t('Lebar slot template (mm)', 'Template slot width (mm)')} value={template.width} min={1} onChange={(width) => commit({ ...template, width })}/>
          <NumberField label={t('Tinggi slot template (mm)', 'Template slot height (mm)')} value={template.height} min={1} onChange={(height) => commit({ ...template, height })}/>
        </div>
        <div className="smail-row">
          <Button disabled={!past.length} onClick={() => {
            const last = past.at(-1);
            if (last && save(last)) { setPast(past.slice(0, -1)); setFuture([template, ...future]); }
          }}>{t('Urungkan', 'Undo')}</Button>
          <Button disabled={!future.length} onClick={() => {
            if (future.length && save(future[0])) { setPast([...past, template]); setFuture(future.slice(1)); }
          }}>{t('Ulangi', 'Redo')}</Button>
          <Button onClick={() => update((current) => ({ ...current, settings: { ...current.settings, templateId: template.id, mode: template.mode } }))}>{t('Gunakan untuk cetak', 'Use for printing')}</Button>
        </div>
        <TemplateCanvas template={template} selected={selected} select={setSelected} label={label}
          sender={state.addresses.find((entry) => entry.id === state.settings.senderId) ?? state.addresses.find((entry) => entry.roles.includes('sender'))}
          recipient={state.addresses.find((entry) => entry.roles.includes('recipient'))}
          onChange={(elements) => commit({ ...template, elements })}/>
        <div className="smail-row smail-bottom">
          <Field label={t('Jenis elemen baru', 'New element type')}><select value={kind} onChange={(event) => setKind(event.target.value as ElementKind)}>
            {ELEMENT_KINDS.map((value) => <option key={value} value={value}>{label(value)}</option>)}
          </select></Field>
          <Button disabled={template.elements.length >= 100} onClick={() => {
            const next = element(kind, 4, 4);
            commit({ ...template, elements: [...template.elements, next] }); setSelected([next.id]);
          }}>{t('Tambah elemen', 'Add element')}</Button>
        </div>
        {!!template.elements.length && <div className="smail-row">
          {template.elements.map((entry, index) => <Button aria-pressed={selected.includes(entry.id)} key={entry.id}
            onClick={(event) => setSelected(event.shiftKey ? selected.includes(entry.id) ? selected.filter((key) => key !== entry.id) : [...selected, entry.id] : [entry.id])}>
            {index + 1}. {label(entry.kind)}{entry.locked ? ' 🔒' : ''}
          </Button>)}
        </div>}
      </section>
      <div className="smail-stack">
        <details className="smail-panel">
          <summary>{t('Tipografi global dan overflow', 'Global typography and overflow')}</summary>
          <div className="smail-stack smail-details">
            <div className="smail-row">
              {(['formal', 'compact', 'large'] as const).map((preset) => <Button key={preset} onClick={() => commit({
                ...template, style: { ...template.style, family: 'Arial', size: preset === 'large' ? 14 : preset === 'compact' ? 8 : 10, paragraphSpacing: preset === 'compact' ? 0 : 1 },
                elements: template.elements.map((entry) => ({ ...entry, bindings: entry.bindings.map((line) => line.id === 'companyName' || line.id === 'heading'
                  ? { ...line, style: { ...line.style, size: preset === 'large' ? 15 : preset === 'compact' ? 9 : 11 } } : line) })),
              })}>{preset === 'formal' ? 'Formal' : preset === 'compact' ? t('Ringkas', 'Compact') : t('Huruf besar', 'Large print')}</Button>)}
            </div>
            <TypographyPanel global style={template.style} inherited={template.style} assets={state.assets} onChange={(style) => commit({ ...template, style: { ...template.style, ...style } })}/>
            <Field label={t('Jika teks terlalu panjang', 'When text overflows')}><select value={template.overflow} onChange={(event) => commit({ ...template, overflow: event.target.value as Template['overflow'] })}>
              <option value="wrap">{t('Bungkus kata dan beri peringatan', 'Wrap text and warn')}</option>
              <option value="shrink">{t('Kecilkan font otomatis', 'Auto-shrink font')}</option>
              <option value="expand">{t('Perbesar kotak jika ada ruang', 'Expand box when space permits')}</option>
              <option value="manual">{t('Sesuaikan secara manual', 'Manually adjust the box')}</option>
            </select></Field>
            <NumberField label={t('Ukuran font minimum (pt)', 'Minimum font size (pt)')} value={template.minimumSize} min={6} max={72} onChange={(minimumSize) => commit({ ...template, minimumSize })}/>
          </div>
        </details>
        {active && <section className="smail-panel smail-stack" key={active.id}>
          <div className="smail-row smail-split"><h2>{label(active.kind)}</h2>
            <Toggle label={t('Kunci posisi', 'Lock position')} value={active.locked} onChange={(locked) => patchElement({ locked })}/></div>
          <div className="smail-fields">
            {([{ key: 'x', label: 'X (mm)', min: -1500 }, { key: 'y', label: 'Y (mm)', min: -1500 },
              { key: 'width', label: t('Lebar (mm)', 'Width (mm)'), min: 1 }, { key: 'height', label: t('Tinggi (mm)', 'Height (mm)'), min: 1 }] as const).map(({ key, label: text, min }) => active.locked
                ? <Field key={key} label={text}><input value={active[key]} readOnly/></Field>
                : <NumberField key={key} label={text} min={min} value={active[key]} onChange={(value) => patchElement({ [key]: value })}/>)}
            {[t('Padding atas', 'Top padding'), t('Padding kanan', 'Right padding'), t('Padding bawah', 'Bottom padding'), t('Padding kiri', 'Left padding')].map((value, index) => <NumberField key={value}
              label={value + ' (mm)'} max={200} value={active.padding[index]} onChange={(next) => {
                const padding = [...active.padding] as LabelElement['padding'];
                padding[index] = next;
                patchElement({ padding });
              }}/>)}
            <NumberField label={t('Margin (mm)', 'Margin (mm)')} max={200} value={active.margin} onChange={(margin) => patchElement({ margin })}/>
            <NumberField label={t('Rotasi (°)', 'Rotation (°)')} min={-360} max={360} value={active.rotation} onChange={(rotation) => patchElement({ rotation })}/>
            <NumberField label="Z-index" min={-1000} max={1000} step={1} value={active.zIndex} onChange={(zIndex) => patchElement({ zIndex })}/>
            <NumberField label={t('Lebar border (mm)', 'Border width (mm)')} max={30} value={active.borderWidth} onChange={(borderWidth) => patchElement({ borderWidth })}/>
            <NumberField label={t('Radius border (mm)', 'Border radius (mm)')} max={200} value={active.radius} onChange={(radius) => patchElement({ radius })}/>
            <Field label={t('Gaya border', 'Border style')}><select value={active.borderStyle} onChange={(event) => patchElement({ borderStyle: event.target.value as LabelElement['borderStyle'] })}>
              <option value="solid">{t('Penuh', 'Solid')}</option><option value="dashed">{t('Putus-putus', 'Dashed')}</option><option value="dotted">{t('Titik-titik', 'Dotted')}</option>
            </select></Field>
            <Field label={t('Warna border', 'Border color')}><input type="color" value={active.borderColor} onChange={(event) => patchElement({ borderColor: event.target.value })}/></Field>
            <Field label={t('Latar belakang', 'Background')}><input type="color" value={active.background === 'transparent' ? '#ffffff' : active.background} onChange={(event) => patchElement({ background: event.target.value })}/></Field>
            <Field label={t('Perataan vertikal', 'Vertical alignment')}><select value={active.vertical} onChange={(event) => patchElement({ vertical: event.target.value as LabelElement['vertical'] })}>
              <option value="top">{t('Atas', 'Top')}</option><option value="middle">{t('Tengah', 'Middle')}</option><option value="bottom">{t('Bawah', 'Bottom')}</option>
            </select></Field>
          </div>
          <div className="smail-row">
            <Toggle label={t('Tampilkan elemen', 'Show element')} value={active.visible} onChange={(visible) => patchElement({ visible })}/>
            <Toggle label={t('Latar transparan', 'Transparent background')} value={active.background === 'transparent'} onChange={(value) => patchElement({ background: value ? 'transparent' : '#ffffff' })}/>
          </div>
          <div className="smail-row">
            <Button disabled={template.elements.length + selected.length > 100} onClick={() => {
              const duplicated = template.elements.filter((entry) => selected.includes(entry.id)).map((entry) => ({ ...structuredClone(entry), id: id(), x: Math.min(1500, entry.x + 2), y: Math.min(1500, entry.y + 2), locked: false }));
              commit({ ...template, elements: [...template.elements, ...duplicated] }); setSelected(duplicated.map((entry) => entry.id));
            }}>{t('Duplikat pilihan', 'Duplicate selection')}</Button>
            <Button className="smail-danger" onClick={() => {
              commit({ ...template, elements: template.elements.filter((entry) => !selected.includes(entry.id)) }); setSelected([]);
            }}>{t('Hapus pilihan', 'Delete selection')}</Button>
          </div>
          {active.kind === 'logo' ? <div className="smail-stack">
            <Field label={t('Unggah logo (PNG/JPG)', 'Upload logo (PNG/JPG)')}><input type="file" accept=".png,.jpg,.jpeg" disabled={uploading || transferring} onChange={(event) => {
              const file = event.target.files?.[0]; event.target.value = ''; if (file) void attach(file);
            }}/></Field>
            <Field label={t('Aset logo', 'Logo asset')}><select value={active.assetId ?? ''} onChange={(event) => patchElement({ assetId: event.target.value || undefined })}>
              <option value="">{t('Pilih logo', 'Choose logo')}</option>
              {state.assets.filter((entry) => entry.format === 'png' || entry.format === 'jpg').map((entry) => <option key={entry.id} value={entry.id}>{entry.name}</option>)}
            </select></Field>
          </div> : !['line', 'cut', 'rectangle'].includes(active.kind) && <>
            <details><summary>{t('Tipografi elemen', 'Element typography')}</summary><div className="smail-details">
              <TypographyPanel assets={state.assets} style={active.style} inherited={template.style} onChange={(style) => patchElement({ style })}/>
            </div></details>
            <details open><summary>{t('Field, teks, dan tipografi per baris', 'Fields, text, and typography per row')}</summary><div className="smail-details">
              <Bindings selected={active} template={template} assets={state.assets} onChange={(bindings) => patchElement({ bindings })}/>
            </div></details>
          </>}
        </section>}
        <section className="smail-panel smail-stack">
          <h2>{t('Font dan logo', 'Fonts and logos')}</h2>
          <Field label={t('Unggah TTF, OTF, PNG, atau JPG', 'Upload TTF, OTF, PNG, or JPG')}>
            <input type="file" accept=".ttf,.otf,.png,.jpg,.jpeg" disabled={uploading || transferring} onChange={(event) => {
              const file = event.target.files?.[0]; event.target.value = ''; if (file) void attach(file);
            }}/>
          </Field>
          <small>{t('Gunakan font yang lisensinya mengizinkan penyematan PDF. Font dan logo yang digunakan ikut ekspor template.', 'Use fonts whose license permits PDF embedding. Linked fonts and logos are included in template exports.')}</small>
        </section>
      </div>
    </div>}
  </div>;
}
