import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import { readAssets } from '../../../utils/smart-mailing/assets';
import { bindLine, MM_TO_PT } from '../../../utils/smart-mailing/layout';
import { type Address, type JobSnapshot, type LabelElement, type Template } from '../../../utils/smart-mailing/model';
import { Button, Toggle, useMailingText } from './controls';

type Interaction = { startX: number; startY: number; elements: LabelElement[]; resize: boolean; alt: boolean };
type Props = {
  template: Template; selected: string[]; recipient?: Address; sender?: Address;
  select: (keys: string[]) => void; onChange: (elements: LabelElement[]) => void;
  label: (kind: LabelElement['kind']) => string;
};

export default function TemplateCanvas({ template, selected, recipient, sender, select, onChange, label }: Props) {
  const { en, t } = useMailingText();
  const viewport = useRef<HTMLDivElement>(null);
  const movement = useRef<Interaction | null>(null);
  const temporary = useRef<LabelElement[] | null>(null);
  const [staging, setStaging] = useState<LabelElement[] | null>(null);
  const [zoom, setZoom] = useState(1);
  const [fit, setFit] = useState(2);
  const [snap, setSnap] = useState(true);
  const [visualAssets, setVisualAssets] = useState<Record<string, string>>({});
  const families = [template.style.family, ...template.elements.flatMap((item) =>
    [item.style.family, ...item.bindings.map((line) => line.style.family)])];
  const wanted = [...new Set([
    ...template.elements.flatMap((item) => item.assetId ? [item.assetId] : []),
    ...families.flatMap((family) => family?.startsWith('asset:') ? [family.slice(6)] : []),
  ])].sort().join(',');
  useEffect(() => {
    if (!wanted) { setVisualAssets({}); return; }
    const faces: FontFace[] = [];
    const urls: string[] = [];
    let alive = true;
    void readAssets().then(async (assets) => {
      const visuals: Record<string, string> = {};
      for (const key of wanted.split(',')) {
        const asset = assets[key];
        if (!asset || !alive) continue;
        if (asset.metadata.format === 'ttf' || asset.metadata.format === 'otf') {
          try {
            const face = await new FontFace('MailingAsset-' + key, asset.bytes).load();
            if (alive) { document.fonts.add(face); faces.push(face); visuals[key] = face.family; }
          } catch { /* PDF generation reports missing or invalid fonts. */ }
        } else {
          const url = URL.createObjectURL(new Blob([asset.bytes], { type: asset.metadata.format === 'png' ? 'image/png' : 'image/jpeg' }));
          urls.push(url);
          visuals[key] = url;
        }
      }
      if (alive) setVisualAssets(visuals);
    }).catch(() => { if (alive) setVisualAssets({}); });
    return () => {
      alive = false;
      for (const face of faces) document.fonts.delete(face);
      for (const url of urls) URL.revokeObjectURL(url);
    };
  }, [wanted]);
  const pixels = fit * zoom;
  const elements = staging ?? template.elements;
  const primary = selected.at(-1);
  const width = template.width * pixels;
  const height = template.height * pixels;
  const fake = { date: new Date().toISOString() } as JobSnapshot;

  useLayoutEffect(() => {
    if (!viewport.current) return;
    const resize = new ResizeObserver(([entry]) => setFit(Math.max(0.25, Math.min(4, (entry.contentRect.width - 48) / template.width, 510 / template.height))));
    resize.observe(viewport.current);
    return () => resize.disconnect();
  }, [template.width, template.height]);

  function begin(event: PointerEvent<HTMLElement>, element: LabelElement, resize: boolean) {
    if (event.button !== 0) return;
    event.stopPropagation();
    const keys = event.shiftKey
      ? selected.includes(element.id) ? selected.filter((key) => key !== element.id) : [...selected, element.id]
      : selected.includes(element.id) ? selected : [element.id];
    select(keys);
    if (element.locked || !keys.includes(element.id)) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    movement.current = {
      startX: event.clientX, startY: event.clientY, resize, alt: event.altKey,
      elements: template.elements.filter((entry) => !entry.locked && (resize ? entry.id === element.id : keys.includes(entry.id))),
    };
  }

  function move(event: PointerEvent) {
    const drag = movement.current;
    if (!drag) return;
    const dx = (event.clientX - drag.startX) / pixels;
    const dy = (event.clientY - drag.startY) / pixels;
    if (Math.abs(dx) + Math.abs(dy) < 0.3) return;
    const round = (value: number) => snap && !drag.alt ? Math.round(value / 2) * 2 : Number(value.toFixed(2));
    const next = template.elements.map((element) => {
      const old = drag.elements.find((entry) => entry.id === element.id);
      if (!old) return element;
      if (drag.resize) return {
        ...element, width: Math.max(1, Math.min(1500, round(old.width + dx))), height: Math.max(1, Math.min(1500, round(old.height + dy))),
      };
      let x = round(old.x + dx), y = round(old.y + dy);
      if (snap && !drag.alt && drag.elements.length === 1) {
        const others = template.elements.filter((entry) => !selected.includes(entry.id));
        const candidatesX = [0, template.width - old.width, ...others.flatMap((entry) => [entry.x, entry.x + entry.width - old.width])];
        const candidatesY = [0, template.height - old.height, ...others.flatMap((entry) => [entry.y, entry.y + entry.height - old.height])];
        x = candidatesX.find((value) => Math.abs(value - x) < 2) ?? x;
        y = candidatesY.find((value) => Math.abs(value - y) < 2) ?? y;
      }
      return { ...element, x: Math.max(-1500, Math.min(1500, x)), y: Math.max(-1500, Math.min(1500, y)) };
    });
    temporary.current = next;
    setStaging(next);
  }
  function finish(commit: boolean) {
    const latest = temporary.current;
    movement.current = null;
    temporary.current = null;
    setStaging(null);
    if (commit && latest) onChange(latest);
  }
  const guide = staging?.find((entry) => entry.id === primary);
  const rulerInterval = pixels < 1 ? 50 : pixels < 2 ? 20 : 10;
  return <div className="smail-stack">
    <div className="smail-row">
      <Button aria-label={t('Perkecil kanvas', 'Zoom canvas out')} onClick={() => setZoom(Math.max(0.5, zoom - 0.25))}>−</Button>
      <span>{Math.round(zoom * 100)}%</span>
      <Button aria-label={t('Perbesar kanvas', 'Zoom canvas in')} onClick={() => setZoom(Math.min(4, zoom + 0.25))}>+</Button>
      <Button onClick={() => setZoom(1)}>{t('Pas ke kanvas', 'Fit canvas')}</Button>
      <Toggle label={t('Kisi 2 mm', 'Snap to 2 mm grid')} value={snap} onChange={setSnap}/>
    </div>
    <div ref={viewport} className="smail-canvas-viewport">
      <div className="smail-designer-ruler" style={{ width, height: height + 24 }}>
        {Array.from({ length: Math.floor(template.width / rulerInterval) + 1 }, (_, index) =>
          <span className="smail-ruler-x" aria-hidden="true" key={'x' + index} style={{ left: index * rulerInterval * pixels }}>{index * rulerInterval}</span>)}
        {Array.from({ length: Math.floor(template.height / rulerInterval) + 1 }, (_, index) =>
          <span className="smail-ruler-y" aria-hidden="true" key={'y' + index} style={{ top: 24 + index * rulerInterval * pixels }}>{index * rulerInterval}</span>)}
        <span className="smail-ruler-unit" aria-hidden="true">mm</span>
        <div className="smail-designer-surface" style={{ width, height, '--grid': `${Math.max(2, pixels * 2)}px` } as CSSProperties}
          tabIndex={0} aria-label={t('Kanvas template. Gunakan tombol panah untuk menggeser elemen yang dipilih.', 'Template canvas. Use arrow keys to move selected elements.')}
          onPointerDown={(event) => { if (event.target === event.currentTarget) select([]); }}
          onPointerMove={move} onPointerUp={() => finish(true)} onPointerCancel={() => finish(false)}
          onKeyDown={(event) => {
            const directions: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
            const direction = directions[event.key];
            if (!direction || !selected.length) return;
            event.preventDefault();
            const step = event.shiftKey ? 5 : 1;
            onChange(template.elements.map((element) => selected.includes(element.id) && !element.locked
              ? { ...element, x: Math.min(1500, Math.max(-1500, element.x + step * direction[0])), y: Math.min(1500, Math.max(-1500, element.y + step * direction[1])) } : element));
          }}>
          {elements.map((element) => {
            if (!element.visible) return null;
            const style = { ...template.style, ...element.style };
            const item = { shipment: { recipient, sender, copies: 1, senderCopies: 1, group: '' }, sequence: 1, elements: [] };
            const text = element.bindings.map((binding) => ({ text: bindLine(binding, fake, item, en), style: { ...style, ...binding.style } }))
              .filter((line) => line.text);
            const logo = element.assetId ? visualAssets[element.assetId] : undefined;
            const selectedElement = selected.includes(element.id);
            return <div key={element.id} role="button" aria-pressed={selectedElement} tabIndex={0} className={`smail-designer-element ${selectedElement ? 'smail-selected' : ''}`}
              aria-label={label(element.kind)} onPointerDown={(event) => begin(event, element, false)}
              onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); select([element.id]); } }}
              style={{
                left: element.x * pixels, top: element.y * pixels, width: element.width * pixels, height: element.height * pixels,
                padding: element.padding.map((value) => value * pixels + 'px').join(' '),
                zIndex: Math.max(1, element.zIndex + (selectedElement ? 2101 : 1001)), transform: `rotate(${element.rotation}deg)`, cursor: element.locked ? 'default' : 'move',
                border: `${element.borderWidth * pixels}px ${element.borderStyle} ${element.borderColor}`,
                borderRadius: element.radius * pixels, background: element.background,
                color: style.color, textAlign: style.align,
                fontSize: Math.max(6, style.size / MM_TO_PT * pixels), lineHeight: style.lineHeight,
                justifyContent: element.vertical === 'middle' ? 'center' : element.vertical === 'bottom' ? 'end' : 'start',
              }}>
              {element.kind === 'line' || element.kind === 'cut'
                ? <span className="smail-designer-line" style={{ borderTopStyle: element.kind === 'cut' ? 'dashed' : element.borderStyle, borderColor: element.borderColor }}/>
                : element.kind === 'logo' && logo ? <img className="smail-designer-logo" src={logo} alt=""/>
                  : <div className="smail-designer-content">
                      {text.length ? text.map(({ text: value, style: row }, index) => <div key={index} style={{
                        color: row.color, textAlign: row.align,
                        fontSize: row.size / MM_TO_PT * pixels, lineHeight: row.lineHeight,
                        fontWeight: row.weight, fontStyle: row.italic ? 'italic' : 'normal',
                        fontFamily: row.family.startsWith('asset:') ? visualAssets[row.family.slice(6)] : row.family,
                        textDecoration: row.underline ? 'underline' : 'none',
                        textTransform: row.casing === 'lower' ? 'lowercase' : row.casing === 'upper' ? 'uppercase' : 'none',
                        letterSpacing: row.letterSpacing / MM_TO_PT * pixels,
                        marginBottom: row.paragraphSpacing / MM_TO_PT * pixels,
                      }}>{value}</div>) : label(element.kind)}
                    </div>}
              {primary === element.id && !element.locked && <span className="smail-resize" aria-hidden="true" onPointerDown={(event) => begin(event, element, true)}/>}
            </div>;
          })}
          {guide && <><div className="smail-guide-x" style={{ left: guide.x * pixels }}/><div className="smail-guide-y" style={{ top: guide.y * pixels }}/></>}
        </div>
      </div>
    </div>
    <small>{t('Shift untuk memilih beberapa elemen. Seret sudut untuk mengubah ukuran. Alt menonaktifkan snap sementara.', 'Shift selects multiple elements. Drag a corner to resize. Hold Alt to temporarily disable snapping.')}</small>
  </div>;
}
