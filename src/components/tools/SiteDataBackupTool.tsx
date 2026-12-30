import { recoveryPoints, recoveryFile, recoveryWarning, type RecoveryPoint } from '../../utils/recovery';
import { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Download, HardDrive, LoaderCircle, ShieldCheck, Upload } from 'lucide-react';
import { applySiteBackupSnapshot, exportSiteBackupFile, readSiteBackupFile, type SiteBackupSnapshot } from '../../utils/site-data-backup';
import { ITINERARY_STORAGE_KEY } from '../../utils/itinerary';
import { QUICK_NOTES_KEY } from '../../utils/quick-notes.mjs';
import { MAILING_KEY } from '../../utils/smart-mailing/storage';

function saveBackupFile(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

export function SiteDataBackupTool() {
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<{ error: boolean; message: string } | null>(null);
  const [pending, setPending] = useState<{ name: string; snapshot: SiteBackupSnapshot } | null>(null);

  const [points, setPoints] = useState<RecoveryPoint[]>([]);
  const [persistent, setPersistent] = useState(false);
  useEffect(() => {
    recoveryPoints().then(setPoints).catch(() => setStatus({error:true,message:'Salinan otomatis tidak dapat dibaca.'}));
    navigator.storage?.persisted?.().then(setPersistent).catch(()=>undefined);
  }, []);
  const requestPersistence = async () => {
    const granted = await navigator.storage.persist().catch(()=>false);
    setPersistent(granted);
    setStatus({error:!granted,message:granted?'Penyimpanan persisten aktif. Tetap simpan cadangan di luar PC.':'Browser belum memberikan penyimpanan persisten. Unduh cadangan secara berkala.'});
  };

  const exportLocal = async () => {
    setBusy(true);
    setStatus(null);
    try {
      saveBackupFile(await exportSiteBackupFile(), `fatihworkingtools-site-backup-${new Date().toISOString().replace(/[:.]/g,'-')}.json`);
      setStatus({ error: false, message: 'Unduhan dimulai. Pastikan file tersimpan dan pindahkan salinan ke media terenkripsi yang bisa dilepas.' });
    } catch (error) {
      setStatus({ error: true, message: error instanceof Error ? error.message : 'Data lokal tidak dapat diekspor.' });
    } finally {
      setBusy(false);
    }
  };

  const previewLocal = async (file?: File, name = file?.name) => {
    if (!file) return;
    setBusy(true);
    setStatus(null);
    setPending(null);
    try {
      setPending({ name: name ?? file.name, snapshot: await readSiteBackupFile(file) });
    } catch (error) {
      setStatus({ error: true, message: error instanceof Error ? error.message : 'File backup tidak dapat dibaca.' });
    } finally {
      setBusy(false);
    }
  };

  const restore = async () => {
    if (!pending || busy) return;
    setBusy(true);
    setStatus(null);
    try {
      await applySiteBackupSnapshot(pending.snapshot);
      window.location.reload();
    } catch (error) {
      setStatus({ error: true, message: error instanceof Error ? error.message : 'File backup tidak dapat dipulihkan.' });
      setBusy(false);
    }
  };

  const usePoint = async (point:RecoveryPoint, shouldRestore:boolean) => {
    setBusy(true);
    setStatus(null);
    try {
      const file = await recoveryFile(point.id);
      const name = 'fatihworkingtools-site-backup-' + point.createdAt.replace(/[:.]/g, '-') + '.json';
      if (shouldRestore) await previewLocal(file, name);
      else saveBackupFile(file, name);
    } catch { setStatus({error:true,message:'Salinan tidak dapat dibuka. Coba salinan lain.'}); }
    finally { setBusy(false); }
  };

  const previewData = pending?.snapshot.data;
  const browserKeys = Object.keys(previewData?.localStorage ?? {});
  const namedKeys = [
    [QUICK_NOTES_KEY, 'Catatan Cepat'],
    [ITINERARY_STORAGE_KEY, 'Itinerary Perjalanan'],
    [MAILING_KEY, 'Smart Mailing'],
    ['fwt.todo-habits.v1', 'To-do & Habit Tracker'],
    ['fwt.study-cards.v1', 'Kartu Belajar'],
  ];
  const modules = namedKeys.filter(([key]) => browserKeys.includes(key)).map(([, label]) => label);
  const otherKeys = browserKeys.length - modules.length;
  if (otherKeys) modules.push(`${otherKeys} entri data dan pengaturan browser lainnya`);
  if (previewData?.finance) modules.push('Buku keuangan');
  if (previewData?.research) modules.push('Notebook riset');

  return <section className="mx-auto max-w-4xl space-y-5">
    <header className="overflow-hidden rounded-3xl bg-gradient-to-br from-slate-950 via-slate-900 to-blue-950 p-5 text-white shadow-lg sm:p-7">
      <div className="flex items-start gap-4">
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-white/10"><HardDrive size={25}/></span>
        <div>
          <p className="text-xs font-semibold uppercase tracking-[.2em] text-blue-200">Backup pribadi</p>
          <h1 className="mt-2 text-2xl font-bold sm:text-3xl">Backup lokal</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-300">Data tetap tersimpan di browser. Salinan otomatis tersimpan di browser ini. Unduh cadangan terpisah untuk melindungi data jika PC rusak atau terkena ransomware. Cadangan tidak dikirim ke server.</p>
        </div>
      </div>
    </header>

    <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-950">
        <AlertTriangle size={18} className="mt-0.5 shrink-0"/>
        <p>File mencakup catatan keuangan dan bon, Catatan Cepat, Itinerary Perjalanan, dokumen Office, notebook riset (teks hasil ekstraksi), data pelacak siklus dan hubungan, buku alamat dan aset Smart Mailing, serta hasil dan pengaturan pemeriksa kemiripan. File asli PDF yang tidak disimpan aplikasi, cache, API key, dan link pendek sementara yang hanya tersimpan di server tidak disertakan. Batas ukuran file backup 100 MB.</p>
      </div>

      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={busy} onClick={() => void exportLocal()} className="inline-flex items-center gap-2 rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-50">
          {busy ? <LoaderCircle size={16} className="animate-spin"/> : <Download size={16}/>}
          {busy ? 'Memproses…' : 'Unduh backup ke laptop'}
        </button>
        <label className={`inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 ${busy ? 'pointer-events-none opacity-50' : ''}`}>
          <Upload size={16}/>Pulihkan dari file<input type="file" accept=".json,application/json" className="sr-only" disabled={busy} onChange={(event) => { void previewLocal(event.target.files?.[0]); event.currentTarget.value = ''; }}/>
        </label>
      </div>

      {status && <div role={status.error ? 'alert' : 'status'} className={`flex items-start gap-2 rounded-xl border p-3 text-sm leading-5 ${status.error ? 'border-rose-200 bg-rose-50 text-rose-800' : 'border-emerald-200 bg-emerald-50 text-emerald-800'}`}>
        {status.error ? <AlertTriangle size={17} className="mt-0.5 shrink-0"/> : <CheckCircle2 size={17} className="mt-0.5 shrink-0"/>}
        <span>{status.message}</span>
      </div>}

      {pending && <section aria-labelledby="backup-preview" className="space-y-3 rounded-xl border border-slate-200 p-4 text-sm text-slate-800">
        <h2 id="backup-preview" className="font-semibold">Pratinjau pemulihan</h2>
        <p className="break-all">{pending.name}</p>
        {modules.length > 0
          ? <ul aria-label="Data dalam cadangan" className="list-disc space-y-1 pl-5">{modules.map((module) => <li key={module}>{module}</li>)}</ul>
          : <p>Cadangan ini tidak berisi data untuk dipulihkan.</p>}
        <p>Jika dilanjutkan, data yang tercantum dapat mengganti data pada profil browser ini.</p>
        <div className="flex flex-wrap gap-2">
          <button type="button" disabled={busy || !modules.length} onClick={() => void restore()} className="rounded-lg bg-blue-700 px-3 py-2 font-semibold text-white disabled:opacity-50">Pulihkan sekarang</button>
          <button type="button" disabled={busy} onClick={() => setPending(null)} className="rounded-lg border border-slate-300 px-3 py-2">Batal</button>
        </div>
      </section>}

      <p className="flex items-start gap-2 border-t border-slate-100 pt-3 text-xs leading-5 text-slate-500"><ShieldCheck size={16} className="mt-0.5 shrink-0"/>File JSON berisi data pribadi tanpa enkripsi. Simpan di media terenkripsi, lepas setelah menyalin, dan uji pemulihan di profil browser terpisah. Gunakan hanya file tepercaya.</p>
    </section>
    <section className="space-y-3 rounded-2xl border bg-white p-5 text-sm text-slate-700">
      <h2 className="font-semibold text-slate-900">Salinan pemulihan otomatis</h2>
      <p>Jika ada data, aplikasi menyimpan hingga tiga salinan saat pertama dibuka per hari atau versi baru dan dua salinan sebelum pemulihan. Menghapus data situs juga menghapus salinan ini.</p>
      {recoveryWarning && <p role="alert" className="text-rose-800">{recoveryWarning}</p>}
      {!points.length && <p>Belum ada salinan otomatis. Gunakan tombol unduh untuk mencadangkan sekarang.</p>}
      {points.map(point=><div key={point.id} className="flex flex-wrap items-center gap-3 border-t pt-3">
        <div className="mr-auto"><strong>{new Date(point.createdAt).toLocaleString('id-ID')}</strong>
        <p className="text-xs">{point.reason==='restore'?'Sebelum pemulihan':'Saat aplikasi dibuka'} · v{point.version} · {Math.ceil(point.size/1024)} KB</p></div>
        <button className="font-semibold text-blue-700" disabled={busy} onClick={()=>void usePoint(point,false)}>Unduh salinan</button>
        <button className="rounded-lg border px-3 py-2" disabled={busy} onClick={()=>void usePoint(point,true)}>Pulihkan salinan</button>
      </div>)}
      {persistent ? <p>Penyimpanan persisten aktif di browser ini.</p> : typeof navigator.storage?.persist === 'function' && <button className="font-semibold text-blue-700" onClick={()=>void requestPersistence()}>Minta browser mempertahankan data saat ruang menipis</button>}
    </section>
  </section>;
}
