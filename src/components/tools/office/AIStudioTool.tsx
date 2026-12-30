import { ImagePlus } from 'lucide-react';
import { OcrEnginePicker } from '../OcrEnginePicker';
import { useEffect, useRef, useState } from 'react';
import { OfficeToolFrame } from './OfficeToolFrame';
import { useOfficeWorker } from './useOfficeWorker';
import { formatDuration } from '../../../utils/natural-sort';
import { ResearchHandoffButton } from '../../common/ResearchHandoffButton';

type StudioMode = 'background' | 'ocr';
type BackgroundProvider = 'local' | 'cloud';

interface CloudCreditState {
  credit: number | null;
  expirationDate: string | null;
  loading: boolean;
  error: string | null;
}

function getErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof Error) return error.message;
  if (typeof error === 'string') return error;
  if (typeof error === 'object' && error !== null && 'message' in error && typeof error.message === 'string') {
    return error.message;
  }
  return fallback;
}

export function AIStudioTool({ initialMode }: { initialMode: StudioMode }) {
  const mode = initialMode;
  const [backgroundProvider, setBackgroundProvider] = useState<BackgroundProvider>('local');
  const [consentToCloudBackground, setConsentToCloudBackground] = useState(false);
  const [files, setFiles] = useState<File[]>([]);
  const [edgeThreshold, setEdgeThreshold] = useState(0);
  const [cpuOnly, setCpuOnly] = useState(true);
  const [cloudCreditState, setCloudCreditState] = useState<CloudCreditState>({ credit: null, expirationDate: null, loading: false, error: null });
  const [creditRefreshKey, setCreditRefreshKey] = useState(0);
  const [language, setLanguage] = useState<'eng' | 'ind'>('ind');
  const [localOcr, setLocalOcr] = useState(true);
  const [consentToOcr, setConsentToOcr] = useState(false);
  const [ocrBusy, setOcrBusy] = useState(false);
  const [ocrProgress, setOcrProgress] = useState(0);
  const [ocrDetail, setOcrDetail] = useState('');
  const [copied, setCopied] = useState(false);
  const [ocrText, setOcrText] = useState('');
  const [ocrComplete, setOcrComplete] = useState(false);
  const [ocrError, setOcrError] = useState<string | null>(null);
  const [ocrElapsed, setOcrElapsed] = useState<number | null>(null);
  const [inputPreviewUrls, setInputPreviewUrls] = useState<string[]>([]);
  const [enlargedPreview, setEnlargedPreview] = useState<{ url: string; label: string } | null>(null);
  const cancelOcrRef = useRef(false);
  const ocrStartedRef = useRef(0);
  const ocrAbortControllerRef = useRef<AbortController | null>(null);
  const { status, run, stop } = useOfficeWorker();

  useEffect(() => () => {
    cancelOcrRef.current = true;
    ocrAbortControllerRef.current?.abort();
  }, []);

  useEffect(() => {
    const urls = files.map((file) => URL.createObjectURL(file));
    setInputPreviewUrls(urls);
    return () => urls.forEach((url) => URL.revokeObjectURL(url));
  }, [files]);

  useEffect(() => {
    if (backgroundProvider !== 'cloud') return;
    let active = true;
    setCloudCreditState((current) => ({ ...current, loading: true, error: null }));
    fetch('/api/withoutbg/credits')
      .then(async (response) => {
        const result = await response.json() as { credit?: unknown; expiration_date?: unknown; error?: unknown };
        if (!response.ok) throw new Error(typeof result.error === 'string' ? result.error : 'Saldo kredit tidak tersedia.');
        if (!Number.isInteger(result.credit) || typeof result.expiration_date !== 'string') {
          throw new Error('Format saldo kredit tidak valid.');
        }
        if (active) setCloudCreditState({ credit: result.credit as number, expirationDate: result.expiration_date, loading: false, error: null });
      })
      .catch((error: unknown) => {
        if (active) setCloudCreditState({
          credit: null,
          expirationDate: null,
          loading: false,
          error: error instanceof Error ? error.message : 'Gagal memuat saldo kredit.',
        });
      });
    return () => { active = false; };
  }, [backgroundProvider, creditRefreshKey, status.finished]);

  const runBackgroundRemoval = () => {
    if (!files.length) return;
    if (backgroundProvider === 'cloud') {
      if (!consentToCloudBackground || cloudCreditState.credit === 0) return;
      run(() => new Worker(new URL('../../../workers/background-removal-cloud.worker.ts', import.meta.url), { type: 'module' }), { files });
      return;
    }
    run(() => new Worker(new URL('../../../workers/background-removal.worker.ts', import.meta.url), { type: 'module' }),
      { files, edgeThreshold, cpuOnly }, [], { retryMessage: { files, edgeThreshold, cpuOnly: true } });
  };

  const runOcr = async () => {
    if (!files.length) return;
    if (!localOcr && !consentToOcr) {
      setOcrError('Setujui pengiriman gambar ke OCR.space terlebih dahulu.');
      return;
    }
    setOcrBusy(true);
    setOcrError(null);
    setOcrText('');
    setCopied(false);
    setOcrElapsed(null);
    setOcrProgress(0);
    cancelOcrRef.current = false;
    const started = performance.now();
    ocrStartedRef.current = started;
    const controller = new AbortController();
    ocrAbortControllerRef.current = controller;
    try {
      if (files.length > 10) throw new Error('Maksimal 10 gambar OCR per batch.');
      if (!localOcr && files.some((file) => file.size > 1024 * 1024)) {
        throw new Error('Paket gratis OCR.space membatasi ukuran setiap gambar hingga 1 MB.');
      }
      const textResults: string[] = [];
      let complete = true;
      if (localOcr) {
        if (files.some(file => !/\.(png|jpe?g|webp|gif|bmp)$/i.test(file.name))) {
          throw new Error('Gunakan PNG, JPG, WebP, GIF atau BMP untuk PaddleOCR.');
        }
        setOcrDetail('Memuat PaddleOCR…');
        const { readLocalFiles } = await import('../../../utils/paddle-ocr');
        const texts = await readLocalFiles(files, controller.signal, setOcrDetail);
        controller.signal.throwIfAborted();
        complete = texts.length === files.length && texts.every((text) => Boolean(text.trim()));
        texts.forEach((text, index) => textResults.push(`--- ${files[index].name} ---\n${text || '[Tidak ada teks]'}`));
        setOcrProgress(1);
      } else {
        if (files.some((file) => !/\.(png|jpe?g|gif|tif|tiff|bmp)$/i.test(file.name))) {
          throw new Error('Format tidak didukung. Gunakan PNG, JPG, GIF, TIFF, atau BMP.');
        }

        for (let index = 0; index < files.length; index += 1) {
          controller.signal.throwIfAborted();
          setOcrDetail(`Mengirim ${index + 1}/${files.length} ke OCR.space: ${files[index].name}`);
          const form = new FormData();
          form.append('file', files[index], files[index].name);
          form.append('language', language);
          const response = await fetch('/api/ocr', { method: 'POST', body: form, signal: controller.signal });
          let result: { text?: unknown; error?: unknown };
          try {
            result = await response.json() as { text?: unknown; error?: unknown };
          } catch {
            throw new Error('Layanan OCR tidak mengirim respons yang valid.');
          }
          if (!response.ok) {
            throw new Error(typeof result.error === 'string' ? `${files[index].name}: ${result.error}` : `OCR gagal (HTTP ${response.status}).`);
          }
          if (typeof result.text !== 'string') throw new Error(`OCR tidak mengirim teks untuk ${files[index].name}.`);
          if (!result.text.trim()) complete = false;
          textResults.push(`--- ${files[index].name} ---\n${result.text.trim()}`);
          setOcrProgress((index + 1) / files.length);
          setOcrDetail(`Selesai membaca ${files[index].name}`);
        }

      }
      const resultText = textResults.join('\n\n');
      if (resultText && !cancelOcrRef.current) {
        setOcrText(resultText);
        setOcrComplete(complete);
        setOcrElapsed((performance.now() - started) / 1000);
        const blob = new Blob([resultText], { type: 'text/plain;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = 'hasil_ocr.txt';
        link.click();
        window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
      }
    } catch (error) {
      if (!controller.signal.aborted && !(error instanceof Error && error.name === 'AbortError')) {
        setOcrError(getErrorMessage(error, 'OCR gagal. Coba gambar lain.'));
      }
    } finally {
      if (ocrAbortControllerRef.current === controller) {
        ocrAbortControllerRef.current = null;
        setOcrBusy(false);
      }
    }
  };

  const cancelOcr = () => {
    cancelOcrRef.current = true;
    ocrAbortControllerRef.current?.abort();
    ocrAbortControllerRef.current = null;
    setOcrBusy(false);
  };

  if (mode === 'background') {
    const selectImages = (selectedFiles: File[]) => {
      setFiles(selectedFiles.filter((file) => file.type.startsWith('image/')));
      setConsentToCloudBackground(false);
    };

    return (
      <div className="mx-auto max-w-4xl space-y-4">
        <OfficeToolFrame
          title="Hapus latar foto"
          description={backgroundProvider === 'local'
            ? 'Gratis tanpa kredit API. Foto diproses langsung di browser dan tetap di perangkatmu.'
            : 'Foto dikirim ke withoutBG untuk diproses. Setiap hasil menggunakan satu kredit.'}
          actionLabel={backgroundProvider === 'cloud' ? 'Hapus latar · 1 kredit per foto' : 'Hapus latar gratis'}
          status={status}
          actionDisabled={!files.length || backgroundProvider === 'cloud' && cloudCreditState.credit === 0}
          onSubmit={runBackgroundRemoval}
          onCancel={stop}
        >
          <label
            className="studio-upload relative block cursor-pointer space-y-2 rounded-xl border-2 border-dashed border-blue-200 bg-blue-50/50 p-4 text-sm font-medium text-gray-700 transition hover:border-blue-400 hover:bg-blue-50"
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => {
              event.preventDefault();
              selectImages(Array.from(event.dataTransfer.files));
            }}
          >
            <span className="studio-pick"><ImagePlus size={21} aria-hidden="true"/>{files.length ? 'Ganti foto' : 'Pilih foto'}</span>
            <span className="block">atau letakkan foto di sini</span>
            <input type="file" aria-label="Pilih foto" accept="image/*" multiple onChange={(event) => selectImages(Array.from(event.target.files ?? []))} className="sr-only" />
            <span className="block text-xs font-normal text-gray-500">
              {files.length ? `${files.length} gambar dipilih` : backgroundProvider === 'local' ? 'Maksimal 12 megapiksel dan 25 MB per foto · Hasil PNG transparan' : 'Maksimal 20 MB per foto'}
            </span>
          </label>
          <fieldset className="space-y-2 rounded-xl border border-gray-200 bg-white p-3">
            <legend className="px-1 text-xs font-bold text-gray-700">Metode penghapusan latar</legend>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" aria-pressed={backgroundProvider === 'local'} onClick={() => { setBackgroundProvider('local'); setConsentToCloudBackground(false); }} className={`rounded-lg border px-3 py-2 text-left text-xs transition ${backgroundProvider === 'local' ? 'border-blue-500 bg-blue-50 text-blue-900' : 'border-gray-200 text-gray-600 hover:bg-gray-50'}`}>
                <span className="block font-bold">Lokal · Gratis</span>
                <span className="mt-1 block font-normal">Tanpa kuota API</span>
              </button>
              <button type="button" aria-pressed={backgroundProvider === 'cloud'} onClick={() => { setBackgroundProvider('cloud'); setConsentToCloudBackground(false); }} className={`rounded-lg border px-3 py-2 text-left text-xs transition ${backgroundProvider === 'cloud' ? 'border-violet-500 bg-violet-50 text-violet-900' : 'border-gray-200 text-gray-600 hover:bg-gray-50'}`}>
                <span className="block font-bold">Cloud · withoutBG</span>
                <span className="mt-1 block font-normal">1 kredit per hasil</span>
              </button>
            </div>
            {backgroundProvider === 'cloud' && (
              <div className="space-y-2 rounded-lg bg-violet-50 px-3 py-2 text-xs text-violet-900" aria-live="polite">
                {cloudCreditState.credit === 0 ? (
                  <p>Kredit habis. <button type="button" className="font-bold underline" onClick={() => { setBackgroundProvider('local'); setConsentToCloudBackground(false); }}>Lanjut gratis di perangkat ini</button></p>
                ) : <label className="flex items-start gap-2"><input type="checkbox" required checked={consentToCloudBackground} onChange={(event) => setConsentToCloudBackground(event.target.checked)} className="mt-0.5"/><span>Saya setuju mengirim foto ke withoutBG untuk menghapus latar. Foto tidak boleh berisi data rahasia atau pribadi yang tidak perlu.</span></label>}
                <div className="flex items-center justify-between gap-2">
                <span>
                  {cloudCreditState.loading
                    ? 'Memuat saldo kredit…'
                    : cloudCreditState.credit !== null
                      ? <>Sisa <strong>{cloudCreditState.credit}</strong> kredit · berlaku s/d {cloudCreditState.expirationDate}</>
                      : cloudCreditState.error || 'Saldo kredit belum tersedia.'}
                </span>
                <button type="button" onClick={() => setCreditRefreshKey((key) => key + 1)} disabled={cloudCreditState.loading} className="shrink-0 font-semibold underline disabled:opacity-50">Perbarui</button>
                </div>
              </div>
            )}
          </fieldset>
          {files.length > 0 && (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {files.map((file, index) => (
                <button
                  key={`${file.name}-${file.lastModified}`}
                  type="button"
                  onClick={() => setEnlargedPreview({ url: inputPreviewUrls[index], label: file.name })}
                  className="overflow-hidden rounded-xl border border-gray-200 bg-white text-left transition hover:border-blue-400"
                >
                  <img src={inputPreviewUrls[index]} alt={`Pratinjau ${file.name}`} className="h-32 w-full object-contain [background-color:#f3f4f6] [background-image:linear-gradient(45deg,#e5e7eb_25%,transparent_25%),linear-gradient(-45deg,#e5e7eb_25%,transparent_25%),linear-gradient(45deg,transparent_75%,#e5e7eb_75%),linear-gradient(-45deg,transparent_75%,#e5e7eb_75%)] [background-size:16px_16px] [background-position:0_0,0_8px,8px_-8px,-8px_0]" />
                  <span className="block truncate px-2 py-1.5 text-[11px] text-gray-600">{file.name}</span>
                </button>
              ))}
            </div>
          )}
          {backgroundProvider === 'local' ? (
            <>
              <div className="studio-settings">
                <div>
                  <strong>Detail tepi</strong>
                  <div className="studio-presets">
                    {([[0, 'Rambut & bulu'], [20, 'Seimbang'], [80, 'Objek tegas']] as const).map(([value, label]) =>
                      <button key={value} type="button" aria-pressed={value === edgeThreshold} onClick={() => setEdgeThreshold(value)}>{label}</button>)}
                  </div>
                  <label>Bersihkan sisa latar · {Math.round(edgeThreshold / 160 * 100)}%
                    <input type="range" min="0" max="160" step="5" value={edgeThreshold} onChange={(event) => setEdgeThreshold(Number(event.target.value))}/>
                  </label>
                  <p>{edgeThreshold === 0 ? 'Pertahankan tepi halus dan bagian semi-transparan.' : 'Turunkan jika detail ikut terhapus. Naikkan jika latar masih menempel.'}</p>
                </div>
                <div>
                  <label>Proses di perangkat
                    <select value={cpuOnly ? 'cpu' : 'auto'} onChange={event => setCpuOnly(event.target.value === 'cpu')}>
                      <option value="cpu">CPU · kompatibel</option>
                      <option value="auto">GPU jika didukung</option>
                    </select>
                  </label>
                  <p>BiRefNet Lite perlu diunduh sekali per mode. Siapkan 192 MB untuk CPU atau 98 MB untuk GPU. GPU yang tidak cocok akan beralih ke CPU.</p>
                  <p>Untuk pemakaian offline, proses satu foto dengan CPU saat online. Gunakan browser yang sama dan pertahankan cache.</p>
                </div>
              </div>
            </>
          ) : (
            <p className="rounded-lg border border-violet-200 bg-violet-50 p-3 text-xs leading-relaxed text-violet-900">
              <strong>Mode Cloud:</strong> gambar dikirim ke withoutBG. Setiap gambar yang berhasil diproses memakai 1 kredit API. Batas 20 MB per gambar dan 10 gambar per menit. Kualitas hasil bergantung pada foto dan model; tidak ada hasil yang bisa dijamin sempurna untuk semua gambar.
            </p>
          )}
        </OfficeToolFrame>
        {status.finished && status.downloads.length > 0 && (
          <section className="space-y-3 rounded-2xl border border-gray-200 bg-white p-4 shadow-sm sm:p-5">
            <div>
              <h2 className="text-sm font-bold text-gray-900">Bandingkan hasil</h2>
              <p className="text-xs text-gray-500">Ketuk gambar untuk melihat pratinjau lebih besar. Latar kotak-kotak menunjukkan transparansi.</p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              {status.downloads.map((download, index) => (
                <div key={download.name} className="space-y-2">
                  <p className="truncate text-xs font-semibold text-gray-700">{files[index]?.name ?? download.name}</p>
                  <div className="grid grid-cols-2 gap-2">
                    {[inputPreviewUrls[index], download.url].map((url, previewIndex) => (
                      <button
                        key={url}
                        type="button"
                        onClick={() => setEnlargedPreview({ url, label: previewIndex === 0 ? 'Foto asli' : 'Hasil tanpa latar' })}
                        className="overflow-hidden rounded-lg border border-gray-200 text-left"
                      >
                        <img
                          src={url}
                          alt={previewIndex === 0 ? 'Foto asli' : 'Hasil tanpa latar'}
                          className="h-44 w-full object-contain [background-color:#f3f4f6] [background-image:linear-gradient(45deg,#e5e7eb_25%,transparent_25%),linear-gradient(-45deg,#e5e7eb_25%,transparent_25%),linear-gradient(45deg,transparent_75%,#e5e7eb_75%),linear-gradient(-45deg,transparent_75%,#e5e7eb_75%)] [background-size:16px_16px] [background-position:0_0,0_8px,8px_-8px,-8px_0]"
                        />
                        <span className="block px-2 py-1 text-[10px] text-gray-500">{previewIndex === 0 ? 'Asli' : 'Hasil'}</span>
                      </button>
                    ))}
                  </div>
                  <a href={download.url} download={download.name} className="block text-xs font-semibold text-blue-700 underline underline-offset-2">Unduh PNG</a>
                </div>
              ))}
            </div>
          </section>
        )}
        {enlargedPreview && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4"
            role="dialog"
            aria-modal="true"
            aria-label={`Pratinjau besar: ${enlargedPreview.label}`}
            onClick={() => setEnlargedPreview(null)}
          >
            <button type="button" onClick={() => setEnlargedPreview(null)} className="absolute right-4 top-4 rounded-full bg-white px-4 py-2 text-sm font-semibold text-gray-900">Tutup</button>
            <figure className="max-h-full max-w-full" onClick={(event) => event.stopPropagation()}>
              <img src={enlargedPreview.url} alt={enlargedPreview.label} className="max-h-[88vh] max-w-[92vw] object-contain" />
              <figcaption className="mt-2 text-center text-sm text-white">{enlargedPreview.label}</figcaption>
            </figure>
          </div>
        )}
      </div>
    );
  }

  const ocrStatus = {
    ...status,
    busy: ocrBusy,
    current: Math.round(ocrProgress * 100),
    total: 100,
    detail: ocrDetail,
    rate: 0,
    elapsedSeconds: ocrBusy ? (performance.now() - ocrStartedRef.current) / 1000 : ocrElapsed ?? 0,
    error: ocrError,
    finished: false,
    outputCount: 0,
    downloads: [],
  };

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <OfficeToolFrame
        title="Bulk Image OCR"
        description="Baca hingga 10 gambar sekaligus, lalu salin atau unduh hasilnya."
        actionLabel="Ekstrak teks dan unduh TXT"
        status={ocrStatus}
        onSubmit={runOcr}
        onCancel={cancelOcr}
      >
        <OcrEnginePicker local={localOcr} disabled={ocrBusy} onChange={value => {
          setLocalOcr(value);
          setConsentToOcr(false);
          setOcrError(null);
          setOcrText('');
        }} />
        <label className="block space-y-2 text-sm font-medium text-gray-700">
          Pilih gambar untuk OCR
          <input required disabled={ocrBusy} type="file" accept={localOcr ? ".png,.jpg,.jpeg,.webp,.gif,.bmp" : ".png,.jpg,.jpeg,.gif,.bmp,.tif,.tiff"} multiple onChange={(event) => { setFiles(Array.from(event.target.files ?? [])); setConsentToOcr(false); setOcrText(''); setOcrError(null); }} className="block w-full rounded-xl border border-gray-200 p-3 text-xs file:mr-3 file:rounded-lg file:border-0 file:bg-blue-50 file:px-3 file:py-2 file:font-semibold file:text-blue-700" />
        </label>
        {!localOcr && <>
          <label className="block space-y-1.5 text-xs font-semibold text-gray-600">
            Bahasa utama
            <select value={language} onChange={(event) => setLanguage(event.target.value as 'eng' | 'ind')} className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm font-normal text-gray-800">
              <option value="ind">Bahasa Indonesia</option>
              <option value="eng">English</option>
            </select>
          </label>
          <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-[11px] leading-relaxed text-amber-900">
            Gambar dikirim ke OCR.space untuk diproses. Batas paket gratis: 1 MB per gambar, maksimal 10 gambar per batch, dan 1.000 konversi per bulan. Hindari dokumen sensitif.
          </p>
          <label className="flex items-start gap-2 text-xs text-gray-700">
            <input type="checkbox" required checked={consentToOcr} onChange={(event) => setConsentToOcr(event.target.checked)} className="mt-0.5" />
            <span>Saya setuju mengirim gambar pilihan ke OCR.space dan telah memastikan gambar tidak berisi data rahasia atau informasi pribadi yang tidak perlu.</span>
          </label>
        </>}
        {ocrBusy && <p className="text-xs text-gray-500">Diproses {localOcr ? 'PaddleOCR' : 'OCR.space'} · {formatDuration((performance.now() - ocrStartedRef.current) / 1000)}</p>}
        {ocrText && (
          <div className="space-y-2">
            <p className="text-xs text-gray-500">Selesai dalam {formatDuration(ocrElapsed ?? 0)}.</p>
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-gray-700">Hasil OCR</span>
              <button type="button" onClick={() => {
                void navigator.clipboard.writeText(ocrText).then(() => setCopied(true)).catch((error: unknown) => setOcrError(getErrorMessage(error, 'Tidak dapat menyalin teks.')));
              }} className="rounded-lg border border-gray-200 px-3 py-1.5 text-xs font-semibold text-gray-700">
                {copied ? 'Tersalin' : 'Salin teks'}
              </button>
            </div>
            <textarea readOnly value={ocrText} rows={10} className="w-full rounded-xl border border-gray-200 bg-gray-50 p-3 font-mono text-xs" />
            {ocrComplete && <ResearchHandoffButton text={ocrText} fileName="hasil_ocr.txt" />}
          </div>
        )}
      </OfficeToolFrame>
    </div>
  );
}
