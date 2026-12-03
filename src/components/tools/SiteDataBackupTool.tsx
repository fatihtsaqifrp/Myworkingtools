import { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Cloud, Download, LoaderCircle, RefreshCw, ShieldCheck, Upload } from 'lucide-react';
import {
  connectGoogleDrive,
  disableDriveSync,
  enableDriveSync,
  exportSiteBackupFile,
  getDriveBackupStatus,
  importSiteBackupFile,
  isDriveSyncEnabled,
  resolveDriveBackupConflict,
  siteBackupEvents,
  syncSiteDataBackup,
  type DriveBackupStatus,
} from '../../utils/site-data-backup';

function saveBackupFile(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

function initialEnabled() {
  try {
    return isDriveSyncEnabled();
  } catch {
    return false;
  }
}

export function SiteDataBackupAgent() {
  useEffect(() => {
    const syncIfReady = () => {
      try {
        if (navigator.onLine && document.visibilityState === 'visible' && isDriveSyncEnabled()) void syncSiteDataBackup();
      } catch (error) {
        const detail: DriveBackupStatus = {
          status: 'error',
          message: error instanceof Error ? error.message : 'Pengaturan backup Google Drive tidak dapat dibaca.',
        };
        window.dispatchEvent(new CustomEvent<DriveBackupStatus>(siteBackupEvents.status, { detail }));
      }
    };
    const interval = window.setInterval(syncIfReady, 60_000);
    window.addEventListener('online', syncIfReady);
    window.addEventListener(siteBackupEvents.token, syncIfReady);
    document.addEventListener('visibilitychange', syncIfReady);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('online', syncIfReady);
      window.removeEventListener(siteBackupEvents.token, syncIfReady);
      document.removeEventListener('visibilitychange', syncIfReady);
    };
  }, []);

  return null;
}

export function SiteDataBackupTool() {
  const [enabled, setEnabled] = useState(initialEnabled);
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<DriveBackupStatus>(() => initialEnabled()
    ? { status: 'needs-auth', message: 'Hubungkan Google Drive untuk memulai atau melanjutkan sinkronisasi.' }
    : getDriveBackupStatus());

  useEffect(() => {
    const onStatus = (event: Event) => setStatus((event as CustomEvent<DriveBackupStatus>).detail);
    window.addEventListener(siteBackupEvents.status, onStatus);
    return () => window.removeEventListener(siteBackupEvents.status, onStatus);
  }, []);

  const connect = async () => {
    if (!enabled && !consent) return;
    setBusy(true);
    try {
      if (!enabled) {
        enableDriveSync();
        setEnabled(true);
      }
      await connectGoogleDrive();
      await syncSiteDataBackup();
    } catch (error) {
      setStatus({ status: 'error', message: error instanceof Error ? error.message : 'Google Drive tidak dapat dihubungkan.' });
    } finally {
      setBusy(false);
    }
  };

  const disconnect = () => {
    try {
      disableDriveSync();
      setEnabled(false);
      setConsent(false);
      setStatus({ status: 'idle', message: 'Sinkronisasi otomatis dimatikan. Cadangan Drive tetap tersimpan.' });
    } catch (error) {
      setStatus({ status: 'error', message: error instanceof Error ? error.message : 'Pengaturan sinkronisasi tidak dapat diubah.' });
    }
  };

  const resolveConflict = async (choice: 'restore-cloud' | 'keep-local') => {
    setBusy(true);
    try {
      await resolveDriveBackupConflict(choice);
    } catch (error) {
      setStatus({ status: 'error', message: error instanceof Error ? error.message : 'Konflik backup tidak dapat diselesaikan.' });
    } finally {
      setBusy(false);
    }
  };

  const exportLocal = async () => {
    setBusy(true);
    try {
      saveBackupFile(await exportSiteBackupFile(), 'fatihworkingtools-site-backup.json');
    } catch (error) {
      setStatus({ status: 'error', message: error instanceof Error ? error.message : 'Data lokal tidak dapat diekspor.' });
    } finally {
      setBusy(false);
    }
  };

  const importLocal = async (file?: File) => {
    if (!file) return;
    if (!window.confirm('Pemulihan akan mengganti data aplikasi yang cocok di browser ini. Lanjutkan?')) return;
    setBusy(true);
    try {
      await importSiteBackupFile(file);
      window.location.reload();
    } catch (error) {
      setStatus({ status: 'error', message: error instanceof Error ? error.message : 'File backup tidak dapat dipulihkan.' });
    } finally {
      setBusy(false);
    }
  };

  const syncing = busy || status.status === 'syncing';

  return <section className="mx-auto max-w-4xl space-y-5">
    <header className="overflow-hidden rounded-3xl bg-gradient-to-br from-slate-950 via-slate-900 to-blue-950 p-5 text-white shadow-lg sm:p-7">
      <div className="flex items-start gap-4">
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-white/10"><Cloud size={25}/></span>
        <div>
          <p className="text-xs font-semibold uppercase tracking-[.2em] text-blue-200">Backup pribadi</p>
          <h1 className="mt-2 text-2xl font-bold sm:text-3xl">Google Drive</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-300">Simpan dan pulihkan data situs antarperangkat memakai akun Google milikmu. File backup berada di area aplikasi Drive yang tersembunyi, bukan database Render.</p>
        </div>
      </div>
    </header>

    <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-950">
        <AlertTriangle size={18} className="mt-0.5 shrink-0"/>
        <p>Backup mencakup catatan keuangan dan bon, dokumen Office, notebook riset (teks hasil ekstraksi), data pelacak siklus dan hubungan, serta hasil dan pengaturan pemeriksa kemiripan. Informasi sensitif ini dikirim ke Google Drive milik akun yang kamu hubungkan. File asli PDF yang tidak disimpan aplikasi, cache, API key, dan link pendek sementara yang hanya tersimpan di server tidak disertakan. Batas backup 50 MB setelah kompresi.</p>
      </div>

      {!enabled && <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 p-3 text-sm leading-5 text-slate-700">
        <input type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} className="mt-1 accent-blue-700"/>
        <span>Saya memahami kategori data yang dicadangkan dan setuju menyimpannya di Google Drive akun saya.</span>
      </label>}

      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={syncing || (!enabled && !consent)} onClick={() => void connect()} className="inline-flex items-center gap-2 rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-50">
          {syncing ? <LoaderCircle size={16} className="animate-spin"/> : <RefreshCw size={16}/>}
          {syncing ? 'Menyinkronkan…' : enabled ? 'Hubungkan / sinkronkan sekarang' : 'Setuju & hubungkan Google Drive'}
        </button>
        <button type="button" disabled={syncing} onClick={() => void exportLocal()} className="inline-flex items-center gap-2 rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"><Download size={16}/>Unduh backup JSON</button>
        <label className={`inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 ${syncing ? 'pointer-events-none opacity-50' : ''}`}><Upload size={16}/>Pulihkan dari file<input type="file" accept=".json,application/json" className="sr-only" disabled={syncing} onChange={(event) => { void importLocal(event.target.files?.[0]); event.currentTarget.value = ''; }}/></label>
      </div>

      {enabled && <button type="button" onClick={disconnect} className="text-xs font-medium text-slate-500 underline hover:text-slate-800">Matikan sinkronisasi otomatis (backup yang sudah ada di Drive tidak dihapus)</button>}

      {status.message && <div role={status.status === 'error' ? 'alert' : 'status'} className={`flex items-start gap-2 rounded-xl border p-3 text-sm leading-5 ${status.status === 'error' ? 'border-rose-200 bg-rose-50 text-rose-800' : status.status === 'conflict' ? 'border-amber-300 bg-amber-50 text-amber-950' : status.status === 'synced' ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-slate-200 bg-slate-50 text-slate-700'}`}>
        {status.status === 'synced' ? <CheckCircle2 size={17} className="mt-0.5 shrink-0"/> : status.status === 'error' || status.status === 'conflict' ? <AlertTriangle size={17} className="mt-0.5 shrink-0"/> : <ShieldCheck size={17} className="mt-0.5 shrink-0"/>}
        <span>{status.message}</span>
      </div>}

      {status.status === 'conflict' && <div className="flex flex-wrap gap-2">
        <button type="button" disabled={syncing} onClick={() => void resolveConflict('restore-cloud')} className="rounded-lg bg-amber-900 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50">Pakai versi Google Drive</button>
        <button type="button" disabled={syncing} onClick={() => void resolveConflict('keep-local')} className="rounded-lg border border-amber-400 bg-white px-3 py-2 text-xs font-semibold text-amber-950 disabled:opacity-50">Pakai data perangkat ini</button>
      </div>}

      <p className="border-t border-slate-100 pt-3 text-xs leading-5 text-slate-500">Sinkronisasi dua arah berjalan saat halaman terbuka, browser online, dan sesi Google masih aktif; sesi perlu dihubungkan kembali setelah habis atau halaman dimuat ulang. Jika dua perangkat mengubah data bersamaan, aplikasi meminta pilihan dan tidak menimpa otomatis. Backup Google lama dari PostgreSQL Render tidak dipindahkan otomatis.</p>
    </section>
  </section>;
}
