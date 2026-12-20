import { APP_VERSION } from '../app-version';
import { readSiteBackupSnapshot, validateSiteBackupSnapshot, type SiteBackupSnapshot } from './site-data-backup';

const STORE = 'points';
type Reason = 'startup' | 'restore';
export type RecoveryPoint = { id: string; version: string; createdAt: string; reason: Reason; size: number };
type RecordWithFile = RecoveryPoint & { file: Blob };
export let recoveryWarning = '';

async function database() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('fwt-recovery-v1', 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: 'id' });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function recoveryPoints(): Promise<RecoveryPoint[]> {
  const db = await database();
  try {
    return await new Promise<RecoveryPoint[]>((resolve, reject) => {
      const request = db.transaction(STORE).objectStore(STORE).getAll();
      request.onsuccess = () =>
        resolve(
          (request.result as RecordWithFile[])
            .map(({ file, ...info }) => info)
            .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
        );
      request.onerror = () => reject(request.error);
    });
  } finally {
    db.close();
  }
}

export async function recoveryFile(id: string): Promise<File> {
  const db = await database();
  try {
    return await new Promise<File>((resolve, reject) => {
      const request = db.transaction(STORE).objectStore(STORE).get(id);
      request.onsuccess = () => {
        if (!request.result) return reject(new Error('Salinan tidak ditemukan. Muat ulang halaman.'));
        resolve(new File([request.result.file], 'backup.json', { type: 'application/json' }));
      };
      request.onerror = () => reject(request.error);
    });
  } finally {
    db.close();
  }
}

export async function checkpoint(reason: Reason, current?: SiteBackupSnapshot) {
  const now = new Date().toISOString();
  const id = reason === 'startup' ? APP_VERSION + '-' + now.slice(0, 10) : 'restore-' + crypto.randomUUID();
  if (reason === 'startup' && (await recoveryPoints()).some((point) => point.id === id)) return;
  const snapshot = validateSiteBackupSnapshot(current ?? (await readSiteBackupSnapshot()));
  if (!snapshot.data.finance && !snapshot.data.research?.length && !Object.keys(snapshot.data.localStorage).length)
    return;
  const file = new Blob([JSON.stringify(snapshot)], { type: 'application/json' });
  if (file.size > 100 * 1024 * 1024) throw new Error('Salinan pemulihan melebihi 100 MB.');
  const record: RecordWithFile = { id, version: APP_VERSION, createdAt: now, reason, file, size: file.size };
  const db = await database();
  try {
    await new Promise<void>((resolve, reject) => {
      // Prune only in the same transaction as the new copy. A quota failure keeps the old copies.
      const tx = db.transaction(STORE, 'readwrite');
      tx.oncomplete = () => resolve();
      tx.onabort = () => reject(tx.error ?? new Error('Tidak dapat menyimpan salinan pemulihan.'));
      const store = tx.objectStore(STORE);
      const read = store.getAll();
      read.onsuccess = () => {
        const records = read.result as RecordWithFile[];
        if (records.some((r) => r.id === id)) return;
        store.add(record);
        const keep = reason === 'startup' ? 3 : 2;
        records
          .filter((r) => r.reason === reason)
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
          .slice(keep - 1)
          .forEach((r) => store.delete(r.id));
      };
    });
  } finally {
    db.close();
  }
}

export async function protectStartup() {
  try {
    await checkpoint('startup');
  } catch {
    recoveryWarning =
      'Salinan otomatis belum tersimpan. Periksa ruang browser dan unduh cadangan sebelum mengubah data.';
  }
}
