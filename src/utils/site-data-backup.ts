export type SiteBackupSnapshot = {
  version: 1;
  createdAt: string;
  data: {
    localStorage: Record<string, string>;
    finance: Record<string, unknown> | null;
    research: ResearchDocument[] | null;
  };
};

export type DriveBackupStatus = {
  status: 'idle' | 'needs-auth' | 'syncing' | 'synced' | 'conflict' | 'error';
  message: string;
};

type DriveFile = {
  id: string;
  name: string;
  mimeType: string;
  version: string;
  modifiedTime: string;
};

type RemoteBackup = { file: DriveFile; snapshot: SiteBackupSnapshot; hash: string };
type PendingConflict = RemoteBackup;
type SyncChoice = 'restore-cloud' | 'keep-local';
type ResearchPage = { file: string; page: number; text: string };
type ResearchDocument = { id: string; name: string; pages: ResearchPage[] };

type GoogleTokenClient = {
  requestAccessToken: (options?: { prompt?: string }) => void;
};

declare global {
  interface Window {
    google?: {
      accounts?: {
        oauth2?: {
          initTokenClient: (options: {
            client_id: string;
            scope: string;
            callback: (response: { access_token?: string; error?: string }) => void;
            error_callback: (response: { type?: string }) => void;
          }) => GoogleTokenClient;
        };
      };
    };
  }
}

const BACKUP_NAME = 'fatihworkingtools-site-backup.json';
const ENABLED_KEY = 'fwt:drive-backup:enabled:v1';
const BASELINE_KEY = 'fwt:drive-backup:baseline:v1';
const MAX_BACKUP_BYTES = 50 * 1024 * 1024;
const MAX_UNCOMPRESSED_BYTES = 100 * 1024 * 1024;
const STORAGE_KEYS = [
  'office.docs.title',
  'office.docs.html',
  'office.sheets.rows',
  'office.slides.items',
  'office.slides.theme',
  'office.slides.font',
  'fatihworkingtools:menstrual-tracker:v1',
  'fwt-friendship-tracker-v1',
  'office.docs.similarity.latest',
  'office.docs.similarity.mode',
] as const;
const STRING_STORAGE_KEYS = new Set([
  'office.docs.title',
  'office.docs.html',
  'office.slides.theme',
  'office.slides.font',
  'office.docs.similarity.mode',
]);
const ARRAY_STORAGE_KEYS = new Set([
  'office.sheets.rows',
  'office.slides.items',
  'fatihworkingtools:menstrual-tracker:v1',
  'fwt-friendship-tracker-v1',
]);
const STATUS_EVENT = 'fwt:drive-backup:status';
const TOKEN_EVENT = 'fwt:drive-backup:token';

let accessToken: string | null = null;
let tokenClientPromise: Promise<void> | null = null;
let lastStatus: DriveBackupStatus = { status: 'idle', message: '' };
let lastRemoteVersion: string | null = null;
let pendingConflict: PendingConflict | null = null;
let syncQueue: Promise<void> = Promise.resolve();

function emitStatus(status: DriveBackupStatus) {
  lastStatus = status;
  window.dispatchEvent(new CustomEvent<DriveBackupStatus>(STATUS_EVENT, { detail: status }));
}

export function getDriveBackupStatus() {
  return lastStatus;
}

export function isDriveSyncEnabled() {
  return localStorage.getItem(ENABLED_KEY) === 'true';
}

export function enableDriveSync() {
  localStorage.setItem(ENABLED_KEY, 'true');
}

export function disableDriveSync() {
  localStorage.removeItem(ENABLED_KEY);
  accessToken = null;
  pendingConflict = null;
  lastRemoteVersion = null;
  emitStatus({ status: 'idle', message: 'Sinkronisasi otomatis dimatikan. Cadangan Drive tetap tersimpan.' });
}

function setAccessToken(token: string | null) {
  accessToken = token;
  lastRemoteVersion = null;
  window.dispatchEvent(new Event(TOKEN_EVENT));
}

async function loadGoogleIdentityServices() {
  if (window.google?.accounts?.oauth2) return;
  if (!tokenClientPromise) {
    tokenClientPromise = new Promise<void>((resolve, reject) => {
      const existing = document.querySelector<HTMLScriptElement>('script[data-google-identity-services]');
      const script = existing ?? document.createElement('script');
      const onLoad = () => {
        const client = window.google?.accounts?.oauth2;
        if (client) resolve();
        else {
          script.remove();
          reject(new Error('Google Drive gagal dimuat. Coba muat ulang halaman.'));
        }
      };
      const onError = () => {
        script.remove();
        reject(new Error('Layanan login Google tidak dapat dimuat. Periksa koneksi internet.'));
      };
      script.addEventListener('load', onLoad, { once: true });
      script.addEventListener('error', onError, { once: true });
      if (!existing) {
        script.src = 'https://accounts.google.com/gsi/client';
        script.async = true;
        script.defer = true;
        script.dataset.googleIdentityServices = 'true';
        document.head.appendChild(script);
      }
    }).catch((error: unknown) => {
      tokenClientPromise = null;
      throw error;
    });
  }
  await tokenClientPromise;
}

export async function connectGoogleDrive() {
  const configResponse = await fetch('/api/drive-config', { cache: 'no-store' });
  const config = await configResponse.json() as { clientId?: string; error?: string };
  if (!configResponse.ok) throw new Error(config.error || 'Konfigurasi Google Drive tidak tersedia.');
  if (!config.clientId) throw new Error('Google Drive belum dikonfigurasi. Admin perlu mengisi GOOGLE_DRIVE_CLIENT_ID di Render.');

  await loadGoogleIdentityServices();
  const oauth = window.google?.accounts?.oauth2;
  if (!oauth) throw new Error('Layanan login Google tidak tersedia. Coba muat ulang halaman.');

  return new Promise<void>((resolve, reject) => {
    const client = oauth.initTokenClient({
      client_id: config.clientId!,
      scope: 'https://www.googleapis.com/auth/drive.appdata',
      callback: (response) => {
        if (!response.access_token) {
          reject(new Error(response.error || 'Izin Google Drive tidak diberikan.'));
          return;
        }
        setAccessToken(response.access_token);
        resolve();
      },
      error_callback: (response) => {
        reject(new Error(response.type === 'popup_failed_to_open'
          ? 'Jendela login Google diblokir browser. Izinkan pop-up lalu coba lagi.'
          : 'Login Google dibatalkan atau gagal. Coba hubungkan ulang.'));
      },
    });
    client.requestAccessToken({ prompt: '' });
  });
}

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

export async function readSiteBackupSnapshot(): Promise<SiteBackupSnapshot> {
  const localStorageData: Record<string, string> = {};
  for (const key of STORAGE_KEYS) {
    const value = localStorage.getItem(key);
    if (value !== null) localStorageData[key] = value;
  }
  const [finance, research] = await Promise.all([
    readDatabaseValue('fatih-finance-ledger-v1', 'app-state', 'main'),
    readDatabaseValue('fwt-research-studio', 'notebooks', 'current'),
  ]);
  if (finance !== null && (typeof finance !== 'object' || Array.isArray(finance))) throw new Error('Format data keuangan lokal tidak dikenali.');
  if (research !== null && !Array.isArray(research)) throw new Error('Format notebook lokal tidak dikenali.');
  return {
    version: 1,
    createdAt: new Date().toISOString(),
    data: {
      localStorage: localStorageData,
      finance: finance as Record<string, unknown> | null,
      research: research as ResearchDocument[] | null,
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
    let parsed: unknown;
    try { parsed = JSON.parse(item) as unknown; } catch { throw new Error(`Nilai ${key} dalam backup tidak valid.`); }
    if (STRING_STORAGE_KEYS.has(key) && typeof parsed !== 'string') throw new Error(`Nilai ${key} dalam backup tidak valid.`);
    if (ARRAY_STORAGE_KEYS.has(key) && !Array.isArray(parsed)) throw new Error(`Nilai ${key} dalam backup tidak valid.`);
    if (key === 'office.docs.similarity.latest' && (!parsed || typeof parsed !== 'object' || Array.isArray(parsed))) throw new Error(`Nilai ${key} dalam backup tidak valid.`);
  }
  if (data.finance !== null && data.finance !== undefined) {
    if (typeof data.finance !== 'object' || Array.isArray(data.finance)) throw new Error('Data keuangan dalam backup tidak valid.');
    const record = data.finance as { id?: unknown; value?: { profiles?: unknown; entries?: unknown } };
    if (record.id !== 'main' || !record.value || !Array.isArray(record.value.profiles) || !Array.isArray(record.value.entries)) throw new Error('Struktur buku keuangan dalam backup tidak valid.');
    const finance = record.value as { profiles: unknown[]; entries: unknown[]; accounts?: unknown; quotes?: unknown };
    if (finance.profiles.some((profile) => !profile || typeof profile !== 'object' || typeof (profile as { id?: unknown }).id !== 'string')) throw new Error('Profil keuangan dalam backup tidak valid.');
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
  return {
    version: 1,
    createdAt: typeof snapshot.createdAt === 'string' ? snapshot.createdAt : new Date().toISOString(),
    data: {
      localStorage: data.localStorage,
      finance: data.finance ?? null,
      research: data.research ?? null,
    },
  };
}

async function writeSiteBackupSnapshot(snapshot: SiteBackupSnapshot) {
  for (const key of STORAGE_KEYS) localStorage.removeItem(key);
  for (const [key, item] of Object.entries(snapshot.data.localStorage)) localStorage.setItem(key, item);
  await Promise.all([
    writeDatabaseValue('fatih-finance-ledger-v1', 'app-state', 'main', snapshot.data.finance),
    writeDatabaseValue('fwt-research-studio', 'notebooks', 'current', snapshot.data.research),
  ]);
}

export async function applySiteBackupSnapshot(value: unknown) {
  const snapshot = validateSiteBackupSnapshot(value);
  const previous = await readSiteBackupSnapshot();
  try {
    await writeSiteBackupSnapshot(snapshot);
  } catch (error) {
    try {
      await writeSiteBackupSnapshot(previous);
    } catch (rollbackError) {
      const cause = rollbackError instanceof Error ? rollbackError.message : 'penyimpanan tidak diketahui';
      throw new Error(`Pemulihan gagal dan data sebelumnya tidak dapat dipulihkan otomatis: ${cause}`);
    }
    throw error;
  }
}

function stableStringify(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map((item) => item === undefined ? 'null' : stableStringify(item)).join(',')}]`;
  if (value && typeof value === 'object') {
    const object = value as Record<string, unknown>;
    return `{${Object.keys(object).filter((key) => object[key] !== undefined).sort().map((key) => `${JSON.stringify(key)}:${stableStringify(object[key])}`).join(',')}}`;
  }
  const serialized = JSON.stringify(value);
  return serialized ?? 'null';
}

export async function hashSiteBackupSnapshot(snapshot: SiteBackupSnapshot) {
  const finance = snapshot.data.finance;
  const data = {
    ...snapshot.data,
    finance: finance
      ? Object.fromEntries(Object.entries(finance).filter(([key]) => key !== 'updatedAt'))
      : null,
  };
  const bytes = new TextEncoder().encode(stableStringify(data));
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

function getBaseline() {
  return localStorage.getItem(BASELINE_KEY);
}

function setBaseline(hash: string) {
  localStorage.setItem(BASELINE_KEY, hash);
}

function hasLocalData(snapshot: SiteBackupSnapshot) {
  return Object.keys(snapshot.data.localStorage).length > 0
    || snapshot.data.finance !== null
    || (snapshot.data.research?.length ?? 0) > 0;
}

async function encodeSnapshot(snapshot: SiteBackupSnapshot) {
  const json = JSON.stringify(snapshot);
  const raw = new Blob([json], { type: 'application/json' });
  if (raw.size > MAX_UNCOMPRESSED_BYTES) throw new Error('Data backup melebihi 100 MB sebelum kompresi. Kurangi lampiran atau data yang tidak diperlukan.');
  if (typeof CompressionStream === 'undefined' || typeof DecompressionStream === 'undefined') {
    if (raw.size > MAX_BACKUP_BYTES) throw new Error('Backup melebihi 50 MB. Hapus lampiran atau data yang tidak diperlukan lalu coba lagi.');
    return raw;
  }
  const compressed = await new Response(raw.stream().pipeThrough(new CompressionStream('gzip'))).blob();
  if (compressed.size > MAX_BACKUP_BYTES) throw new Error('Backup terkompresi melebihi 50 MB. Hapus data yang tidak diperlukan lalu coba lagi.');
  return new Blob([compressed], { type: 'application/gzip' });
}

async function decodeSnapshot(blob: Blob): Promise<SiteBackupSnapshot> {
  if (blob.size > MAX_BACKUP_BYTES) throw new Error('Ukuran backup Drive melebihi batas 50 MB.');
  const bytes = new Uint8Array(await blob.slice(0, 2).arrayBuffer());
  let content: string;
  if (bytes[0] === 0x1f && bytes[1] === 0x8b) {
    if (typeof DecompressionStream === 'undefined') throw new Error('Browser ini tidak mendukung pemulihan backup terkompresi. Gunakan browser versi terbaru.');
    const reader = blob.stream().pipeThrough(new DecompressionStream('gzip')).getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > MAX_UNCOMPRESSED_BYTES) {
        await reader.cancel();
        throw new Error('Backup Drive melebihi batas 100 MB setelah dibuka.');
      }
      chunks.push(value);
    }
    const output = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) {
      output.set(chunk, offset);
      offset += chunk.byteLength;
    }
    content = new TextDecoder().decode(output);
  } else {
    content = await blob.text();
  }
  return validateSiteBackupSnapshot(JSON.parse(content) as unknown);
}

async function driveFetch(url: string, init: RequestInit = {}) {
  if (!accessToken) throw new Error('Hubungkan ulang Google Drive untuk melanjutkan sinkronisasi.');
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${accessToken}`);
  const response = await fetch(url, {
    ...init,
    headers,
  });
  if (response.status === 401) {
    setAccessToken(null);
    throw new Error('Sesi Google Drive berakhir. Hubungkan ulang untuk melanjutkan sinkronisasi.');
  }
  if (!response.ok) {
    const result = await response.json().catch(() => ({})) as { error?: { message?: string } };
    throw new Error(result.error?.message || `Google Drive gagal merespons (HTTP ${response.status}).`);
  }
  return response;
}

async function findDriveBackup(): Promise<DriveFile | null> {
  const query = new URLSearchParams({
    spaces: 'appDataFolder',
    q: `name = '${BACKUP_NAME}' and 'appDataFolder' in parents and trashed = false`,
    fields: 'files(id,name,mimeType,version,modifiedTime)',
    pageSize: '10',
  });
  const response = await driveFetch(`https://www.googleapis.com/drive/v3/files?${query}`);
  const result = await response.json() as { files?: DriveFile[] };
  const files = result.files ?? [];
  files.sort((left, right) => Date.parse(right.modifiedTime) - Date.parse(left.modifiedTime));
  return files[0] ?? null;
}

async function downloadDriveBackup(file: DriveFile): Promise<RemoteBackup> {
  const response = await driveFetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(file.id)}?alt=media`);
  const snapshot = await decodeSnapshot(await response.blob());
  return { file, snapshot, hash: await hashSiteBackupSnapshot(snapshot) };
}

function multipartBody(metadata: object, content: Blob) {
  const boundary = `fwt-${crypto.randomUUID()}`;
  const body = new Blob([
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(metadata)}\r\n`,
    `--${boundary}\r\nContent-Type: ${content.type}\r\n\r\n`,
    content,
    `\r\n--${boundary}--`,
  ]);
  return { body, contentType: `multipart/related; boundary=${boundary}` };
}

async function uploadDriveBackup(snapshot: SiteBackupSnapshot, file: DriveFile | null) {
  const content = await encodeSnapshot(snapshot);
  const metadata = file ? { name: BACKUP_NAME } : { name: BACKUP_NAME, parents: ['appDataFolder'] };
  const { body, contentType } = multipartBody(metadata, content);
  const endpoint = file
    ? `https://www.googleapis.com/upload/drive/v3/files/${encodeURIComponent(file.id)}?uploadType=multipart&fields=id,name,mimeType,version,modifiedTime`
    : 'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,mimeType,version,modifiedTime';
  const response = await driveFetch(endpoint, {
    method: file ? 'PATCH' : 'POST',
    headers: { 'Content-Type': contentType },
    body,
  });
  return response.json() as Promise<DriveFile>;
}

async function reconcileSnapshot() {
  if (!accessToken) {
    emitStatus({ status: 'needs-auth', message: 'Hubungkan Google Drive untuk memulai atau melanjutkan sinkronisasi.' });
    return;
  }
  if (!isDriveSyncEnabled()) return;

  emitStatus({ status: 'syncing', message: 'Memeriksa data lokal dan Google Drive…' });
  const local = await readSiteBackupSnapshot();
  const localHash = await hashSiteBackupSnapshot(local);
  const remoteFile = await findDriveBackup();
  const baseline = getBaseline();

  if (!remoteFile) {
    if (hasLocalData(local)) {
      await uploadDriveBackup(local, null);
      setBaseline(localHash);
      lastRemoteVersion = null;
    } else {
      setBaseline(localHash);
    }
    emitStatus({ status: 'synced', message: 'Google Drive siap. Belum ada data lokal untuk dicadangkan.' });
    return;
  }

  if (lastRemoteVersion === remoteFile.version && baseline === localHash) {
    emitStatus({ status: 'synced', message: 'Data sudah tersinkron.' });
    return;
  }
  const remote = await downloadDriveBackup(remoteFile);
  lastRemoteVersion = remote.file.version;

  if (localHash === remote.hash) {
    setBaseline(localHash);
    emitStatus({ status: 'synced', message: 'Data lokal dan Google Drive sudah sama.' });
    return;
  }

  if (!baseline) {
    if (!hasLocalData(local)) {
      await applySiteBackupSnapshot(remote.snapshot);
      setBaseline(remote.hash);
      emitStatus({ status: 'synced', message: 'Data dari Google Drive dipulihkan. Halaman akan dimuat ulang.' });
      window.location.reload();
      return;
    }
    pendingConflict = remote;
    emitStatus({ status: 'conflict', message: 'Ditemukan data lokal dan backup Drive. Pilih versi yang ingin dipakai.' });
    return;
  }

  const localChanged = localHash !== baseline;
  const remoteChanged = remote.hash !== baseline;
  if (localChanged && !remoteChanged) {
    const updatedFile = await uploadDriveBackup(local, remote.file);
    lastRemoteVersion = updatedFile.version;
    setBaseline(localHash);
    emitStatus({ status: 'synced', message: 'Perubahan lokal sudah dicadangkan ke Google Drive.' });
  } else if (!localChanged && remoteChanged) {
    await applySiteBackupSnapshot(remote.snapshot);
    setBaseline(remote.hash);
    emitStatus({ status: 'synced', message: 'Perubahan dari Google Drive dipulihkan. Halaman akan dimuat ulang.' });
    window.location.reload();
  } else {
    pendingConflict = remote;
    emitStatus({ status: 'conflict', message: 'Perangkat ini dan Google Drive berubah bersamaan. Pilih versi yang ingin dipakai.' });
  }
}

export function syncSiteDataBackup() {
  const task = syncQueue.then(reconcileSnapshot);
  syncQueue = task.catch((error: unknown) => {
    emitStatus({
      status: 'error',
      message: error instanceof Error ? error.message : 'Sinkronisasi Google Drive gagal.',
    });
  });
  return task.catch((error: unknown) => {
    emitStatus({
      status: 'error',
      message: error instanceof Error ? error.message : 'Sinkronisasi Google Drive gagal.',
    });
  });
}

export async function resolveDriveBackupConflict(choice: SyncChoice) {
  if (!pendingConflict) throw new Error('Tidak ada konflik backup yang perlu diselesaikan.');
  const remote = pendingConflict;
  pendingConflict = null;
  if (choice === 'restore-cloud') {
    await applySiteBackupSnapshot(remote.snapshot);
    setBaseline(remote.hash);
    lastRemoteVersion = remote.file.version;
    emitStatus({ status: 'synced', message: 'Data Google Drive dipulihkan. Halaman akan dimuat ulang.' });
    window.location.reload();
    return;
  }
  const local = await readSiteBackupSnapshot();
  const hash = await hashSiteBackupSnapshot(local);
  const updatedFile = await uploadDriveBackup(local, remote.file);
  setBaseline(hash);
  lastRemoteVersion = updatedFile.version;
  emitStatus({ status: 'synced', message: 'Data lokal menggantikan backup Google Drive.' });
}

export async function importSiteBackupFile(file: File) {
  const snapshot = validateSiteBackupSnapshot(JSON.parse(await file.text()) as unknown);
  await applySiteBackupSnapshot(snapshot);
  localStorage.removeItem(BASELINE_KEY);
}

export async function exportSiteBackupFile() {
  const snapshot = await readSiteBackupSnapshot();
  return new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json' });
}

export const siteBackupEvents = { status: STATUS_EVENT, token: TOKEN_EVENT };
