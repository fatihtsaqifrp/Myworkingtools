import { exportAssets, importAssets, validateExportedAssets, type ExportedAsset } from './asset-transfer.ts';
import type { AssetStore } from './assets.ts';
import { id, type Template, type Typography } from './model.ts';
import { validTemplate } from './storage.ts';

export const MAX_TEMPLATE_FILE_BYTES = 20 * 1024 * 1024;
type TemplateFile = { version: 1; template: Template; assets?: ExportedAsset[] };

function familyId(style: Partial<Typography>) {
  return style.family?.startsWith('asset:') ? style.family.slice(6) : undefined;
}

export function referencedTemplateAssets(template: Template) {
  const fonts = [familyId(template.style)];
  const logos = new Set<string>();
  for (const item of template.elements) {
    if (item.assetId && item.kind === 'logo') logos.add(item.assetId);
    fonts.push(familyId(item.style), ...item.bindings.map((line) => familyId(line.style)));
  }
  return { fonts: new Set(fonts.filter((key): key is string => Boolean(key))), logos };
}

export function exportTemplateFile(template: Template, library: AssetStore = {}): TemplateFile {
  const { fonts, logos } = referencedTemplateAssets(template);
  const assets = [...new Set([...fonts, ...logos])].map((key) => {
    if (!Object.hasOwn(library, key)) throw new Error('A linked logo or font is unavailable.');
    return [key, library[key]] as const;
  });
  return { version: 1, template, ...(assets.length ? { assets: exportAssets(Object.fromEntries(assets)) } : {}) };
}

export function importTemplateFile(value: unknown): { template: Template; assets: AssetStore } {
  if (!value || typeof value !== 'object') throw new Error('Invalid Smart Mailing template.');
  const file = value as Partial<TemplateFile>;
  if (file.version !== 1 || !validTemplate(file.template)) throw new Error('Invalid Smart Mailing template.');

  const { fonts, logos } = referencedTemplateAssets(file.template);
  const provided = file.assets === undefined ? [] : validateExportedAssets(file.assets);
  for (const { metadata } of provided) {
    const correctKind = metadata.format === 'ttf' || metadata.format === 'otf'
      ? fonts.has(metadata.id) && !logos.has(metadata.id)
      : logos.has(metadata.id) && !fonts.has(metadata.id);
    if (!correctKind) throw new Error('The template contains an unrelated or incompatible asset.');
  }

  const ids = new Map<string, string>();
  // Imported assets get new IDs so they cannot replace files used by existing templates.
  const assets = importAssets(provided.map(({ metadata, base64 }) => {
    const nextId = id();
    ids.set(metadata.id, nextId);
    return { metadata: { ...metadata, id: nextId }, base64 };
  }));
  const remapStyle = <T extends Partial<Typography>>(style: T): T => {
    const previous = familyId(style);
    const next = previous && ids.get(previous);
    return next ? { ...style, family: 'asset:' + next } : style;
  };
  const template: Template = {
    ...file.template, id: id(), style: remapStyle(file.template.style),
    elements: file.template.elements.map((element) => ({
      ...element,
      assetId: element.assetId ? ids.get(element.assetId) ?? element.assetId : undefined,
      style: remapStyle(element.style),
      bindings: element.bindings.map((line) => ({ ...line, style: remapStyle(line.style) })),
    })),
  };
  return { template, assets };
}
