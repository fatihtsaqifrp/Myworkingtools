import type { AssetStore, BinaryAsset } from './assets.ts';
import type { AssetMetadata } from './model.ts';
import { validAsset } from './storage.ts';

export type ExportedAsset = { metadata: AssetMetadata; base64: string };

export function exportAssets(assets: AssetStore): ExportedAsset[] {
  return Object.values(assets).map(({ metadata, bytes }) => {
    const view = new Uint8Array(bytes);
    const chunks: string[] = [];
    const chunkSize = 0x6000; // Multiples of three keep base64 chunk boundaries aligned.
    for (let offset = 0; offset < view.length; offset += chunkSize) {
      chunks.push(btoa(String.fromCharCode(...view.subarray(offset, offset + chunkSize))));
    }
    return { metadata, base64: chunks.join('') };
  });
}

export function validateExportedAssets(value: unknown): ExportedAsset[] {
  if (!Array.isArray(value) || value.length > 1000) throw new Error('Invalid Smart Mailing binary assets.');
  const keys = new Set<string>();
  let total = 0;
  for (const asset of value) {
    if (!validAsset(asset?.metadata) || keys.has(asset.metadata.id) || typeof asset.base64 !== 'string'
      || !asset.base64.length || asset.base64.length > Math.ceil((10 * 1024 * 1024) / 3) * 4
      || asset.base64.length % 4 !== 0 || /[^a-z0-9+/=]/i.test(asset.base64)
      || !/^[^=]*={0,2}$/.test(asset.base64)) throw new Error('Invalid Smart Mailing binary asset.');
    keys.add(asset.metadata.id);
    total += asset.base64.length;
    if (total > 95 * 1024 * 1024) throw new Error('Smart Mailing binary assets exceed the backup limit.');
  }
  return value as ExportedAsset[];
}

export function importAssets(value: ExportedAsset[]): AssetStore {
  return Object.fromEntries(value.map(({ metadata, base64 }): [string, BinaryAsset] => [
    metadata.id, { metadata, bytes: Uint8Array.from(atob(base64), (char) => char.charCodeAt(0)).buffer },
  ]));
}
