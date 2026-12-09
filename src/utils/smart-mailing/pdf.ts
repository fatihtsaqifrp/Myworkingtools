import {
  PDFDocument, StandardFonts, concatTransformationMatrix, popGraphicsState, pushGraphicsState, rgb, PrintScaling, Duplex,
  type PDFFont, type PDFImage, type PDFPage,
} from 'pdf-lib';
import { buildLayout, bindLine, dimensions, MM_TO_PT, type LayoutPage, type PositionedElement } from './layout.ts';
import type { AssetStore } from './assets.ts';
import type { JobSnapshot, Typography } from './model.ts';

const pt = (value: number) => value * MM_TO_PT;
const black = rgb(0, 0, 0);
const hex = (value: string) => rgb(...([1, 3, 5].map((start) => parseInt(value.slice(start, start + 2), 16) / 255) as [number, number, number]));
const standardFamilies: Record<string, StandardFonts[]> = {
  sans: [StandardFonts.Helvetica, StandardFonts.HelveticaBold, StandardFonts.HelveticaOblique, StandardFonts.HelveticaBoldOblique],
  serif: [StandardFonts.TimesRoman, StandardFonts.TimesRomanBold, StandardFonts.TimesRomanItalic, StandardFonts.TimesRomanBoldItalic],
  mono: [StandardFonts.Courier, StandardFonts.CourierBold, StandardFonts.CourierOblique, StandardFonts.CourierBoldOblique],
};
export function fallbackFamily(family: string) {
  if (family === 'Helvetica') return 'Helvetica';
  if (family === 'Courier New') return 'Courier';
  if (['Times New Roman', 'Cambria', 'Georgia', 'Noto Serif'].includes(family)) return 'Times Roman';
  return 'Helvetica';
}

function standardFont(style: Typography) {
  const family = fallbackFamily(style.family);
  const group = family === 'Courier' ? 'mono' : family === 'Times Roman' ? 'serif' : 'sans';
  return standardFamilies[group][Number(style.weight === 700) + Number(style.italic) * 2];
}

function measure(font: PDFFont, text: string, style: Typography) {
  if (style.letterSpacing) {
    const chars = [...text];
    return chars.reduce((sum, char) => sum + font.widthOfTextAtSize(char, style.size), 0)
      + Math.max(0, chars.length - 1) * style.letterSpacing;
  }
  return font.widthOfTextAtSize(text, style.size);
}

export function wrapText(text: string, maxWidth: number, width: (text: string) => number) {
  const result: string[] = [];
  for (const paragraph of text.replace(/\t/g, '    ').split(/\r\n|\n|\r/)) {
    let current = '';
    const words = paragraph.match(/\S+|[ \u00a0]+/gu) ?? [];
    for (const word of words) {
      if (width(current + word) <= maxWidth) { current += word; continue; }
      if (current.trim()) { result.push(current.trimEnd()); current = ''; }
      if (!word.trim()) continue;
      if (width(word) <= maxWidth) { current = word; continue; }
      for (const char of word) {
        if (current && width(current + char) > maxWidth) { result.push(current); current = ''; }
        current += char;
      }
    }
    result.push(current.trimEnd());
  }
  return result;
}

type TextLine = { text: string; font: PDFFont; style: Typography; lineHeight: number; width: number; after: number };
function compose(inputs: { text: string; font: PDFFont; style: Typography }[], width: number, shrink: number, minimum: number) {
  const lines: TextLine[] = [];
  for (const input of inputs) {
    const style = { ...input.style, size: Math.max(Math.min(input.style.size, minimum), input.style.size - shrink) };
    const lineHeight = Math.max(input.font.heightAtSize(style.size), style.size * style.lineHeight);
    const wrapped = wrapText(input.text, width, (value) => measure(input.font, value, style));
    for (const [index, line] of wrapped.entries()) {
      lines.push({ text: line, font: input.font, style, lineHeight, width: measure(input.font, line, style), after: index === wrapped.length - 1 ? style.paragraphSpacing : 0 });
    }
  }
  if (lines.length) lines[lines.length - 1].after = 0;
  return { lines, height: lines.reduce((sum, line) => sum + line.lineHeight + line.after, 0), tooWide: lines.some((line) => line.width > width + 0.01) };
}

function roundedPath(width: number, height: number, radius: number) {
  const r = Math.min(width / 2, height / 2, radius);
  return `M ${r} 0 H ${width - r} Q ${width} 0 ${width} ${r} V ${height - r} Q ${width} ${height} ${width - r} ${height} H ${r} Q 0 ${height} 0 ${height - r} V ${r} Q 0 0 ${r} 0 Z`;
}

function drawTextLine(page: PDFPage, line: TextLine, x: number, baseline: number) {
  const { style, font, text } = line;
  const options = { font, size: style.size, color: hex(style.color), y: baseline };
  if (style.letterSpacing) {
    let cursor = x;
    for (const char of text) {
      page.drawText(char, { ...options, x: cursor });
      cursor += font.widthOfTextAtSize(char, style.size) + style.letterSpacing;
    }
  } else page.drawText(text, { ...options, x });
  if (style.underline && text) page.drawLine({
    start: { x, y: baseline - style.size * 0.12 }, end: { x: x + line.width, y: baseline - style.size * 0.12 },
    thickness: Math.max(0.4, style.size * 0.06), color: options.color,
  });
}

export async function generatePdf(
  snapshot: JobSnapshot, assets: AssetStore = {}, options: {
    english?: boolean; pages?: number[]; progress?: (completed: number, total: number) => void; signal?: AbortSignal; print?: boolean;
    loadUnicodeFont?: () => Promise<ArrayBuffer>;
  } = {},
) {
  const layout = buildLayout(snapshot);
  const warnings = new Set(layout.warnings);
  const errors = new Set(layout.errors);
  if (!layout.pages.length || errors.size) return { bytes: null, warnings: [...warnings], errors: [...errors] };
  const selected = layout.pages.filter((_, index) => !options.pages || options.pages.includes(index + 1));
  if (!selected.length) return { bytes: null, warnings: [...warnings], errors: ['invalid-page-selection'] };
  const doc = await PDFDocument.create();
  doc.setTitle('Smart Mailing');
  const viewer = doc.catalog.getOrCreateViewerPreferences();
  viewer.setPrintScaling(PrintScaling.None);
  if (snapshot.mode === 'duplex' && !snapshot.paper.duplex.startsWith('manual')) {
    viewer.setDuplex(snapshot.paper.duplex === 'long' ? Duplex.DuplexFlipLongEdge : Duplex.DuplexFlipShortEdge);
  }
  if (options.print) doc.addJavaScript('OpenPrintDialog', 'this.print({bUI:true,bSilent:false,bShrinkToFit:false});');
  const fonts = new Map<string, PDFFont>();
  const images = new Map<string, PDFImage>();
  const characterSets = new Map<PDFFont, Set<number>>();
  let fontkitRegistered = false;
  const registerFontkit = async () => {
    if (fontkitRegistered) return;
    doc.registerFontkit((await import('@pdf-lib/fontkit')).default);
    fontkitRegistered = true;
  };
  const supports = (font: PDFFont, text: string) => {
    if (!characterSets.has(font)) characterSets.set(font, new Set(font.getCharacterSet()));
    return [...text].every((char) => /[\r\n\t]/.test(char) || characterSets.get(font)!.has(char.codePointAt(0)!));
  };
  const unicodeFont = async () => {
    if (!fonts.has('noto-sans')) {
      const bytes = await options.loadUnicodeFont?.();
      if (!bytes) throw new Error('Unicode font unavailable.');
      await registerFontkit();
      fonts.set('noto-sans', await doc.embedFont(bytes, { subset: true }));
    }
    return fonts.get('noto-sans')!;
  };
  const getFont = async (style: Typography, text: string) => {
    if (style.family === 'Noto Sans' && options.loadUnicodeFont) {
      if (style.italic || style.weight === 700) warnings.add('noto-regular');
      return unicodeFont();
    }
    if (style.family.startsWith('asset:')) {
      const asset = assets[style.family.slice(6)];
      if (!asset || (asset.metadata.format !== 'ttf' && asset.metadata.format !== 'otf')) {
        errors.add('missing-font');
        return doc.embedFont(StandardFonts.Helvetica);
      }
      if (!fonts.has(style.family)) {
        await registerFontkit();
        fonts.set(style.family, await doc.embedFont(asset.bytes));
      }
      if (style.italic || style.weight === 700) warnings.add('custom-font-style');
      return fonts.get(style.family)!;
    }
    const name = standardFont(style);
    if (!fonts.has(name)) fonts.set(name, await doc.embedFont(name));
    if (!supports(fonts.get(name)!, text) && options.loadUnicodeFont) {
      warnings.add(`font:${style.family} → Noto Sans`);
      return unicodeFont();
    }
    if (style.family !== 'Helvetica') warnings.add(`font:${style.family} → ${fallbackFamily(style.family)}`);
    return fonts.get(name)!;
  };
  const draw = async (page: PDFPage, positioned: PositionedElement, pageLayout: LayoutPage) => {
    const { element, item, x, y, slotY, slotHeight } = positioned;
    const [top, right, bottom, left] = element.padding.map(pt);
    const boxWidth = pt(element.width);
    let boxHeight = pt(element.height);
    const width = boxWidth - left - right;
    let composition: ReturnType<typeof compose> = { lines: [], height: 0, tooWide: false };
    if (!['logo', 'line', 'cut', 'rectangle'].includes(element.kind)) {
      try {
        const inputs = [];
        for (const binding of element.bindings) {
          const text = bindLine(binding, snapshot, item, snapshot.english ?? options.english);
          if (!text) continue;
          const style = { ...snapshot.template.style, ...element.style, ...binding.style };
          const cased = style.casing === 'upper' ? text.toUpperCase() : style.casing === 'lower' ? text.toLowerCase() : text;
          const font = await getFont(style, cased);
          if (!supports(font, cased)) throw new Error('Missing glyph');
          inputs.push({ text: cased, font, style });
        }
        if (inputs.length && (width <= 0 || boxHeight <= top + bottom)) errors.add(`overflow:${item.sequence}:${element.kind}`);
        if (width > 0) {
          composition = compose(inputs, width, 0, snapshot.template.minimumSize);
          const fits = (value: typeof composition) => !value.tooWide && value.height <= boxHeight - top - bottom + 0.01;
          if (snapshot.template.overflow === 'shrink' && !fits(composition)) {
            let low = 1;
            let high = Math.ceil(Math.max(0, ...inputs.map(({ style }) => style.size - snapshot.template.minimumSize)) * 2);
            if (high > 0) {
              composition = compose(inputs, width, high / 2, snapshot.template.minimumSize);
              if (fits(composition)) while (low < high) {
                const middle = Math.floor((low + high) / 2);
                const trial = compose(inputs, width, middle / 2, snapshot.template.minimumSize);
                if (fits(trial)) { high = middle; composition = trial; }
                else low = middle + 1;
              }
            }
          }
          if (snapshot.template.overflow === 'expand' && !element.rotation && composition.height > boxHeight - top - bottom) {
            const siblingTop = pageLayout.elements.filter((other) => other !== positioned && other.item === item
              && other.x < x + element.width && other.x + other.element.width > x && other.y >= y + element.height)
              .reduce((limit, other) => Math.min(limit, other.y - other.element.margin), slotY + slotHeight);
            boxHeight = Math.min(pt(siblingTop - y - element.margin), composition.height + top + bottom);
          }
          if (composition.height > boxHeight - top - bottom + 0.01 || composition.tooWide) {
            errors.add(`overflow:${item.sequence}:${element.kind}`);
            composition.lines = [];
          }
        }
      } catch {
        errors.add(`glyph:${item.sequence}:${element.kind}`);
      }
    }
    const angle = -element.rotation * Math.PI / 180;
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    const centerX = pt(x) + boxWidth / 2;
    const centerY = pt(pageLayout.height - y) - boxHeight / 2;
    page.pushOperators(pushGraphicsState(), concatTransformationMatrix(c, s, -s, c,
      centerX - c * boxWidth / 2 - s * boxHeight / 2,
      centerY - s * boxWidth / 2 + c * boxHeight / 2));
    const stroke = pt(element.borderWidth);
    const dash = element.borderStyle === 'dashed' ? [Math.max(2, stroke * 3), Math.max(2, stroke * 2)]
      : element.borderStyle === 'dotted' ? [Math.max(0.5, stroke), Math.max(1, stroke * 2)] : undefined;
    const border = snapshot.paper.borders || !['recipient', 'sender'].includes(element.kind) ? stroke : 0;
    if (element.kind === 'line' || element.kind === 'cut') {
      page.drawLine({ start: { x: 0, y: -boxHeight / 2 }, end: { x: boxWidth, y: -boxHeight / 2 },
        color: hex(element.borderColor), thickness: stroke || 0.5, dashArray: element.kind === 'cut' ? [3, 2] : dash });
    } else if (border || element.background !== 'transparent') {
      const fill = element.background === 'transparent' ? undefined : hex(element.background);
      page.drawSvgPath(roundedPath(boxWidth, boxHeight, pt(element.radius)), {
        x: 0, y: 0, borderWidth: border, borderColor: border ? hex(element.borderColor) : undefined,
        borderDashArray: dash, color: fill,
      });
    }
    if (element.kind === 'logo') {
      const asset = element.assetId ? assets[element.assetId] : undefined;
      if (!asset || (asset.metadata.format !== 'png' && asset.metadata.format !== 'jpg')) errors.add('missing-logo');
      else {
        try {
          let image = images.get(asset.metadata.id);
          if (!image) {
            image = asset.metadata.format === 'png' ? await doc.embedPng(asset.bytes) : await doc.embedJpg(asset.bytes);
            images.set(asset.metadata.id, image);
          }
          const imageHeight = boxHeight - top - bottom;
          if (width <= 0 || imageHeight <= 0) errors.add(`overflow:${item.sequence}:${element.kind}`);
          else {
            const scaled = image.scaleToFit(width, imageHeight);
            page.drawImage(image, { ...scaled, x: left + (width - scaled.width) / 2, y: -top - (imageHeight + scaled.height) / 2 });
          }
        } catch { errors.add('invalid-logo'); }
      }
    }
    const slack = Math.max(0, boxHeight - top - bottom - composition.height);
    let baseline = -top - (element.vertical === 'middle' ? slack / 2 : element.vertical === 'bottom' ? slack : 0);
    for (const line of composition.lines) {
      const lineX = left + (line.style.align === 'center' ? (width - line.width) / 2 : line.style.align === 'right' ? width - line.width : 0);
      drawTextLine(page, line, lineX, baseline - line.font.heightAtSize(line.style.size, { descender: false }));
      baseline -= line.lineHeight + line.after;
    }
    page.pushOperators(popGraphicsState());
  };
  for (const [index, pageLayout] of selected.entries()) {
    options.signal?.throwIfAborted();
    const page = doc.addPage([pt(pageLayout.width), pt(pageLayout.height)]);
    for (const mark of pageLayout.marks) {
      for (const x of [mark.x, mark.x + mark.width]) {
        for (const y of [mark.y, mark.y + mark.height]) {
          page.drawLine({ start: { x: pt(x - 1), y: pt(pageLayout.height - y) }, end: { x: pt(x + 1), y: pt(pageLayout.height - y) }, thickness: 0.2, color: black });
          page.drawLine({ start: { x: pt(x), y: pt(pageLayout.height - y - 1) }, end: { x: pt(x), y: pt(pageLayout.height - y + 1) }, thickness: 0.2, color: black });
        }
      }
    }
    for (const positioned of pageLayout.elements) await draw(page, positioned, pageLayout);
    options.progress?.(index + 1, selected.length);
    if ((index + 1) % 4 === 0) await new Promise<void>((resolve) => setTimeout(resolve, 0));
  }
  return { bytes: await doc.save(), warnings: [...warnings], errors: [...errors] };
}

export async function calibrationPdf(paper: JobSnapshot['paper'], english: boolean) {
  const [width, height] = dimensions(paper);
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const page = doc.addPage([pt(width), pt(height)]);
  doc.catalog.getOrCreateViewerPreferences().setPrintScaling(PrintScaling.None);
  const [top, right, bottom, left] = paper.margins;
  const x = pt(left + paper.offsetX);
  const y = pt(bottom - paper.offsetY);
  const w = pt(width - left - right);
  const h = pt(height - top - bottom);
  if (w <= 0 || h <= 0) throw new Error('Invalid printable area.');
  page.drawRectangle({ x, y, width: w, height: h, borderColor: black, borderWidth: 0.5 });
  const measure = Math.max(1, Math.min(100, Math.floor(w / MM_TO_PT - 12)));
  page.drawText(english ? 'Calibration at Actual Size / 100%' : 'Kalibrasi pada Actual Size / 100%', { x: x + pt(5), y: y + h - pt(8), size: 10, font });
  page.drawText(`${measure} mm`, { x: x + pt(5), y: y + h - pt(16), size: 9, font });
  for (const end of [0, measure]) {
    page.drawLine({ start: { x: x + pt(5 + end), y: y + h - pt(23) }, end: { x: x + pt(5 + end), y: y + h - pt(19) }, color: black, thickness: 0.5 });
  }
  page.drawLine({ start: { x: x + pt(5), y: y + h - pt(21) }, end: { x: x + pt(5 + measure), y: y + h - pt(21) }, color: black, thickness: 0.5 });
  return doc.save();
}
