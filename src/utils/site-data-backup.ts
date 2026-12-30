export type SiteBackupSnapshot = {
  version: 1;
  createdAt: string;
  data: {
    localStorage: Record<string, string>;
    finance: Record<string, unknown> | null;
    research: ResearchDocument[] | null;
    smartMailingAssets?: ExportedAsset[];
  };
};

import { validForecastArchive } from './finance-forecast.ts';
import { validateTodoData } from './todo-habits.mjs';
import { validateQuickNotes } from './quick-notes.mjs';
import { validateTemplateLibrary } from './document-templates.mjs';
import { validateInvoiceDraft } from './invoice.mjs';
import { validateMenstrualDailyLogs } from './menstrual-daily.mjs';
import { validateStudyCards } from './study-cards.mjs';
import { ITINERARY_STORAGE_KEY, validateItineraryTrips } from './itinerary.ts';
import { MAILING_KEY, migrateMailingState } from './smart-mailing/storage.ts';
import { exportAssets, importAssets, validateExportedAssets, type ExportedAsset } from './smart-mailing/asset-transfer.ts';

type ResearchPage = { file: string; page: number; text: string };
type ResearchDocument = { id: string; name: string; pages: ResearchPage[] };

const STORAGE_KEYS = [
  'office.docs.title',
  'office.docs.html',
  'office.sheets.rows',
  'office.slides.items',
  'office.slides.theme',
  'office.slides.font',
  'fatihworkingtools:menstrual-tracker:v1',
  'fwt.menstrual-daily.v1',
  'fwt-friendship-tracker-v1',
  'office.docs.similarity.latest',
  'office.docs.similarity.mode',
  'fwt.todo-habits.v1',
  'fwt.quick-notes.v1',
  'fwt.favorites.v1',
  'fwt.recent.v1',
  'fwt.profession.v1',
  'fwt.document-templates.v1',
  'fwt.invoice.v1',
  'fwt.invoice-sequence.v1',
  'fwt.study-cards.v1',
  ITINERARY_STORAGE_KEY,
  MAILING_KEY,
] as const;
const STRING_STORAGE_KEYS = new Set([
  'office.docs.title',
  'office.docs.html',
  'office.slides.theme',
  'office.slides.font',
  'office.docs.similarity.mode',
  'fwt.profession.v1',
]);
const ARRAY_STORAGE_KEYS = new Set([
  'office.sheets.rows',
  'office.slides.items',
  'fatihworkingtools:menstrual-tracker:v1',
  'fwt.menstrual-daily.v1',
  'fwt.study-cards.v1',
  'fwt-friendship-tracker-v1',
  'fwt.favorites.v1',
  'fwt.recent.v1',
]);
const MAX_BACKUP_BYTES = 100 * 1024 * 1024;

function openDatabase(name: string, storeName: string) {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(name, 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(storeName)) {
        if (name === 'fatih-finance-ledger-v1') request.result.createObjectStore(storeName, { keyPath: 'id' });
        else request.result.createObjectStore(storeName);
      }
    };
    request.onsuccess = () => {
      if (!request.result.objectStoreNames.contains(storeName)) {
        request.result.close();
        reject(new Error(`Penyimpanan ${name} tidak memiliki format yang dikenal.`));
        return;
      }
      resolve(request.result);
    };
    request.onerror = () => reject(request.error ?? new Error(`Penyimpanan ${name} tidak dapat dibuka.`));
  });
}

async function readDatabaseValue(name: string, storeName: string, key: IDBValidKey) {
  const db = await openDatabase(name, storeName);
  return new Promise<unknown>((resolve, reject) => {
    const transaction = db.transaction(storeName, 'readonly');
    const request = transaction.objectStore(storeName).get(key);
    request.onsuccess = () => resolve(request.result ?? null);
    request.onerror = () => reject(request.error ?? new Error(`Data ${name} tidak dapat dibaca.`));
    transaction.oncomplete = () => db.close();
    transaction.onerror = () => { db.close(); reject(transaction.error ?? new Error(`Data ${name} tidak dapat dibaca.`)); };
  });
}

async function writeDatabaseValue(name: string, storeName: string, key: IDBValidKey, value: unknown) {
  const db = await openDatabase(name, storeName);
  return new Promise<void>((resolve, reject) => {
    const transaction = db.transaction(storeName, 'readwrite');
    const store = transaction.objectStore(storeName);
    if (value === null) store.delete(key);
    else if (name === 'fatih-finance-ledger-v1') store.put(value);
    else store.put(value, key);
    transaction.oncomplete = () => { db.close(); resolve(); };
    transaction.onerror = () => { db.close(); reject(transaction.error ?? new Error(`Data ${name} tidak dapat disimpan.`)); };
    transaction.onabort = () => { db.close(); reject(transaction.error ?? new Error(`Data ${name} tidak dapat disimpan.`)); };
  });
}

export async function readSiteBackupSnapshot(forRollback = false): Promise<SiteBackupSnapshot> {
  const localStorageData: Record<string, string> = {};
  for (const key of STORAGE_KEYS) {
    const value = localStorage.getItem(key);
    if (value !== null) localStorageData[key] = value;
  }
  const [finance, research] = await Promise.all([
    readDatabaseValue('fatih-finance-ledger-v1', 'app-state', 'main'),
    readDatabaseValue('fwt-research-studio', 'notebooks', 'current'),
  ]);
  const mailing = localStorageData[MAILING_KEY];
  let metadata: ReturnType<typeof migrateMailingState>['assets'] = [];
  try { if (mailing) metadata = migrateMailingState(JSON.parse(mailing)).assets; }
  catch (error) { if (!forRollback) throw error; }
  const assetLibrary = metadata.length || (forRollback && mailing)
    ? await (await import('./smart-mailing/assets.ts')).readAssets() : {};
  if (!forRollback && metadata.some(({ id }) => !Object.hasOwn(assetLibrary, id))) throw new Error('Aset Smart Mailing tidak lengkap.');
  const selectedAssets = forRollback ? Object.keys(assetLibrary) : metadata.map(({ id }) => id);
  const smartMailingAssets = selectedAssets.length ? exportAssets(Object.fromEntries(selectedAssets.map((id) => [id, assetLibrary[id]]))) : undefined;
  if (finance !== null && (typeof finance !== 'object' || Array.isArray(finance))) throw new Error('Format data keuangan lokal tidak dikenali.');
  if (research !== null && !Array.isArray(research)) throw new Error('Format notebook lokal tidak dikenali.');
  return {
    version: 1,
    createdAt: new Date().toISOString(),
    data: {
      localStorage: localStorageData,
      finance: finance as Record<string, unknown> | null,
      research: research as ResearchDocument[] | null,
      ...(smartMailingAssets ? { smartMailingAssets } : {}),
    },
  };
}

export function validateSiteBackupSnapshot(value: unknown): SiteBackupSnapshot {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Format file backup tidak valid.');
  const snapshot = value as Partial<SiteBackupSnapshot>;
  if (snapshot.version !== 1 || !snapshot.data || typeof snapshot.data !== 'object') throw new Error('Versi atau format backup tidak didukung.');
  const data = snapshot.data as Partial<SiteBackupSnapshot['data']>;
  if (!data.localStorage || typeof data.localStorage !== 'object' || Array.isArray(data.localStorage)) throw new Error('Data browser dalam backup tidak valid.');
  for (const [key, item] of Object.entries(data.localStorage)) {
    if (!(STORAGE_KEYS as readonly string[]).includes(key) || typeof item !== 'string') throw new Error('Backup berisi kunci browser yang tidak diizinkan.');
    if (key === 'office.docs.similarity.mode' && (item === 'manual' || item === 'auto')) continue;
    let parsed: unknown;
    try { parsed = JSON.parse(item) as unknown; } catch { throw new Error(`Nilai ${key} dalam backup tidak valid.`); }
    if (STRING_STORAGE_KEYS.has(key) && typeof parsed !== 'string') throw new Error(`Nilai ${key} dalam backup tidak valid.`);
    if (ARRAY_STORAGE_KEYS.has(key) && !Array.isArray(parsed)) throw new Error(`Nilai ${key} dalam backup tidak valid.`);
    if (key === 'office.docs.similarity.latest' && (!parsed || typeof parsed !== 'object' || Array.isArray(parsed))) throw new Error(`Nilai ${key} dalam backup tidak valid.`);
    if (key === MAILING_KEY) migrateMailingState(parsed);
    if (key === 'fwt.todo-habits.v1' && !validateTodoData(parsed)) throw new Error(`Nilai ${key} dalam backup tidak valid.`);
    if (key === 'fwt.quick-notes.v1' && !validateQuickNotes(parsed)) throw new Error(`Nilai ${key} dalam backup tidak valid.`);
    if ((key === 'fwt.favorites.v1' || key === 'fwt.recent.v1') && (!Array.isArray(parsed) || parsed.some((id) => typeof id !== 'string') || (key === 'fwt.recent.v1' && parsed.length > 8))) throw new Error(`Nilai ${key} dalam backup tidak valid.`);
    if (key === 'fwt.profession.v1' && !['teacher', 'student', 'health', 'business-it', 'admin-hr', 'finance-sme', 'creator', 'engineer', 'other'].includes(String(parsed))) throw new Error(`Nilai ${key} dalam backup tidak valid.`);
    if (key === 'fwt.document-templates.v1' && !validateTemplateLibrary(parsed)) throw new Error(`Nilai ${key} dalam backup tidak valid.`);
    if (key === 'fwt.invoice.v1' && !validateInvoiceDraft(parsed)) throw new Error(`Nilai ${key} dalam backup tidak valid.`);
    if (key === 'fwt.menstrual-daily.v1') validateMenstrualDailyLogs(parsed);
    if (key === 'fwt.study-cards.v1') validateStudyCards(parsed);
    if (key === ITINERARY_STORAGE_KEY && !validateItineraryTrips(parsed)) throw new Error('Data Itinerary Perjalanan dalam backup tidak valid.');
    if (key === 'fwt.invoice-sequence.v1') { const counter = parsed as { version?: unknown; year?: unknown; sequence?: unknown } | null; if (!counter || counter.version !== 1 || !Number.isInteger(counter.year) || !Number.isInteger(counter.sequence) || Number(counter.sequence) < 0) throw new Error(`Nilai ${key} dalam backup tidak valid.`); }
  }
  if (data.finance !== null && data.finance !== undefined) {
    if (typeof data.finance !== 'object' || Array.isArray(data.finance)) throw new Error('Data keuangan dalam backup tidak valid.');
    const record = data.finance as { id?: unknown; value?: { profiles?: unknown; entries?: unknown } };
    if (record.id !== 'main' || !record.value || !Array.isArray(record.value.profiles) || !Array.isArray(record.value.entries)) throw new Error('Struktur buku keuangan dalam backup tidak valid.');
    const finance = record.value as { profiles: unknown[]; entries: unknown[]; accounts?: unknown; quotes?: unknown };
    if (!finance.profiles.length || finance.profiles.some((profile) => !profile || typeof profile !== 'object' || typeof (profile as { id?: unknown }).id !== 'string')) throw new Error('Profil keuangan dalam backup tidak valid.');
    for (const profile of finance.profiles) {
      const { forecasts } = profile as { forecasts?: unknown };
      if (forecasts !== undefined && !validForecastArchive(forecasts)) throw new Error('Riwayat proyeksi dalam backup tidak valid.');
    }
    if (finance.entries.some((entry) => !entry || typeof entry !== 'object' || typeof (entry as { id?: unknown }).id !== 'string' || typeof (entry as { profileId?: unknown }).profileId !== 'string')) throw new Error('Transaksi keuangan dalam backup tidak valid.');
    if (finance.accounts !== undefined && !Array.isArray(finance.accounts)) throw new Error('Rekening dalam backup tidak valid.');
    if (finance.quotes !== undefined && (!finance.quotes || typeof finance.quotes !== 'object' || Array.isArray(finance.quotes))) throw new Error('Nilai investasi dalam backup tidak valid.');
  }
  if (data.research !== null && data.research !== undefined) {
    if (!Array.isArray(data.research)) throw new Error('Notebook dalam backup tidak valid.');
    for (const document of data.research) {
      if (!document || typeof document !== 'object' || typeof (document as ResearchDocument).id !== 'string' || typeof (document as ResearchDocument).name !== 'string' || !Array.isArray((document as ResearchDocument).pages)) throw new Error('Dokumen notebook dalam backup tidak valid.');
      if ((document as ResearchDocument).pages.some((page) => !page || typeof page.file !== 'string' || !Number.isFinite(page.page) || typeof page.text !== 'string')) throw new Error('Halaman notebook dalam backup tidak valid.');
    }
  }
  const smartMailingAssets = data.smartMailingAssets === undefined ? undefined : validateExportedAssets(data.smartMailingAssets);
  const workspace = data.localStorage[MAILING_KEY];
  const metadata = workspace ? migrateMailingState(JSON.parse(workspace)).assets : [];
  const files = new Map(smartMailingAssets?.map((asset) => [asset.metadata.id, asset.metadata]));
  if (metadata.length !== files.size || metadata.some((asset) => {
    const file = files.get(asset.id);
    return !file || file.name !== asset.name || file.format !== asset.format;
  })) throw new Error('Aset biner Smart Mailing tidak cocok dengan metadata backup.');
  return {
    version: 1,
    createdAt: typeof snapshot.createdAt === 'string' ? snapshot.createdAt : new Date().toISOString(),
    data: {
      localStorage: data.localStorage,
      finance: data.finance ?? null,
      research: data.research ?? null,
      ...(smartMailingAssets ? { smartMailingAssets } : {}),
    },
  };
}

async function writeSiteBackupSnapshot(snapshot: SiteBackupSnapshot, restoreMailingAssets: boolean, writeFinance: boolean, writeResearch: boolean) {
  for (const key of STORAGE_KEYS) {
    if (!Object.hasOwn(snapshot.data.localStorage, key)) localStorage.removeItem(key);
  }
  for (const [key, item] of Object.entries(snapshot.data.localStorage)) localStorage.setItem(key, item);
  // Settle every write before rollback so no earlier write can finish after it.
  const writes = await Promise.allSettled([
    ...(restoreMailingAssets ? [import('./smart-mailing/assets.ts').then(({ writeAssets }) =>
      writeAssets(importAssets(snapshot.data.smartMailingAssets ?? [])))] : []),
    ...(writeFinance ? [writeDatabaseValue('fatih-finance-ledger-v1', 'app-state', 'main', snapshot.data.finance)] : []),
    ...(writeResearch ? [writeDatabaseValue('fwt-research-studio', 'notebooks', 'current', snapshot.data.research)] : []),
  ]);
  const failed = writes.find((result) => result.status === 'rejected');
  if (failed?.status === 'rejected') throw failed.reason;
}

export async function applySiteBackupSnapshot(value: unknown) {
  const snapshot = validateSiteBackupSnapshot(value);
  const previous = await readSiteBackupSnapshot(true);
  const { checkpoint } = await import('./recovery');
  await checkpoint('restore', previous);
  // Backups from older releases may lack whole modules. Preserve those modules.
  const restoreMailingAssets = Object.hasOwn(snapshot.data.localStorage, MAILING_KEY);
  const writeFinance = snapshot.data.finance !== null;
  const writeResearch = snapshot.data.research !== null;
  if (snapshot.data.finance) snapshot.data.finance = { ...snapshot.data.finance, updatedAt: new Date().toISOString() };
  snapshot.data.localStorage = { ...previous.data.localStorage, ...snapshot.data.localStorage };
  try {
    await writeSiteBackupSnapshot(snapshot, restoreMailingAssets, writeFinance, writeResearch);
  } catch (error) {
    try {
      await writeSiteBackupSnapshot(previous, restoreMailingAssets, writeFinance, writeResearch);
    } catch (rollbackError) {
      const cause = rollbackError instanceof Error ? rollbackError.message : 'penyimpanan tidak diketahui';
      throw new Error(`Pemulihan gagal dan data sebelumnya tidak dapat dipulihkan otomatis: ${cause}`);
    }
    throw error;
  }
}

export async function readSiteBackupFile(file: File): Promise<SiteBackupSnapshot> {
  if (file.size > MAX_BACKUP_BYTES) throw new Error('File backup melebihi batas 100 MB.');
  const text = await file.text();
  let value: unknown;
  try { value = JSON.parse(text) as unknown; }
  catch { throw new Error('File backup tidak dapat dibaca. Pilih file JSON yang diunduh dari Backup lokal.'); }
  return validateSiteBackupSnapshot(value);
}

export async function exportSiteBackupFile() {
  const snapshot = validateSiteBackupSnapshot(await readSiteBackupSnapshot());
  const backup = new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json' });
  if (backup.size > MAX_BACKUP_BYTES) throw new Error('File backup melebihi batas 100 MB.');
  return backup;
}
