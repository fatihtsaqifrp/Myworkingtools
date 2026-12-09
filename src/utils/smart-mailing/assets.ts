import type { AssetMetadata } from './model.ts';

export type BinaryAsset = { metadata: AssetMetadata; bytes: ArrayBuffer };
export type AssetStore = Record<string, BinaryAsset>;

function transact<T>(mode: IDBTransactionMode, operation: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('smart-mailing-assets', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('assets');
    open.onerror = () => reject(open.error);
    open.onblocked = () => reject(new Error('Smart Mailing asset database is busy.'));
    open.onsuccess = () => {
      const db = open.result;
      const transaction = db.transaction('assets', mode);
      const request = operation(transaction.objectStore('assets'));
      transaction.oncomplete = () => { db.close(); resolve(request.result); };
      transaction.onabort = () => { db.close(); reject(transaction.error ?? new Error('Asset storage failed.')); };
    };
  });
}

export async function readAssets(): Promise<AssetStore> {
  return (await transact('readonly', (store) => store.get('library'))) ?? {};
}

export async function writeAssets(value: AssetStore) {
  await transact('readwrite', (store) => store.put(value, 'library'));
}

async function editAssets(update: (current: AssetStore) => AssetStore): Promise<void> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('smart-mailing-assets', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('assets');
    open.onerror = () => reject(open.error);
    open.onblocked = () => reject(new Error('Smart Mailing asset database is busy.'));
    open.onsuccess = () => {
      const db = open.result;
      const transaction = db.transaction('assets', 'readwrite');
      const store = transaction.objectStore('assets');
      const read = store.get('library');
      read.onsuccess = () => store.put(update(read.result ?? {}), 'library');
      transaction.oncomplete = () => { db.close(); resolve(); };
      transaction.onabort = () => { db.close(); reject(transaction.error ?? new Error('Asset storage failed.')); };
    };
  });
}

export function storeAssets(assets: AssetStore) {
  return editAssets((current) => ({ ...current, ...assets }));
}

export function removeAssets(ids: string[]) {
  const remove = new Set(ids);
  return editAssets((current) => Object.fromEntries(Object.entries(current).filter(([id]) => !remove.has(id))));
}
