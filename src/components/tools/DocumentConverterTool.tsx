import { useEffect, useState } from 'react';
import {
  convertDocument,
  detectConversionSource,
  type ConversionFormat,
  type ConversionMode,
} from '../../utils/document-converter';
import { formatBytes } from '../../utils/natural-sort';

interface DownloadResult {
  name: string;
  url: string;
  warnings: string[];
}

const FORMAT_LABELS: Record<ConversionFormat, string> = {
  pdf: 'PDF',
  docx: 'Word (.docx)',
  xlsx: 'Excel (.xlsx)',
  csv: 'CSV (.csv)',
  pptx: 'PowerPoint (.pptx)',
  png: 'Gambar (.png)',
};

const ACCEPTED_FORMATS = '.pdf,.docx,.xlsx,.xls,.csv,.pptx,.jpg,.jpeg,.png,.webp';

export function DocumentConverterTool() {
  const [file, setFile] = useState<File | null>(null);
  const [sourceFormat, setSourceFormat] = useState<ConversionFormat | 'image' | null>(null);
  const [targetFormat, setTargetFormat] = useState<ConversionFormat>('docx');
  const [mode, setMode] = useState<ConversionMode>('editable');
  const [useCloudConvert, setUseCloudConvert] = useState(false);
  const [cloudQuota, setCloudQuota] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [download, setDownload] = useState<DownloadResult | null>(null);
  const [dragging, setDragging] = useState(false);

  useEffect(() => () => {
    if (download) URL.revokeObjectURL(download.url);
  }, [download]);

  useEffect(() => {
    let active = true;
    fetch('/api/cloudconvert/quota')
      .then(async (response) => response.ok ? response.json() : null)
      .then((result) => {
        if (active && Number.isFinite(result?.credits)) setCloudQuota(result.credits);
      })
      .catch(() => {});
    return () => { active = false; };
  }, []);

  const selectFile = (selected: File | undefined) => {
    if (!selected) return;
    try {
      const format = detectConversionSource(selected);
      setFile(selected);
      setSourceFormat(format);
      setTargetFormat(format === 'docx' ? 'pdf' : 'docx');
      setMode('visual');
      setError(null);
      setDownload(null);
    } catch (reason) {
      setFile(null);
      setSourceFormat(null);
      setDownload(null);
      setError(reason instanceof Error ? reason.message : 'Format file tidak didukung.');
    }
  };

  const convert = async () => {
    if (!file || !sourceFormat) return;
    setBusy(true);
    setError(null);
    setDownload(null);
    try {
      if (useCloudConvert) {
        const form = new FormData();
        form.append('file', file, file.name);
        form.append('target', targetFormat);
        const response = await fetch('/api/convert-cloud', { method: 'POST', body: form });
        if (!response.ok) {
          const result = await response.json().catch(() => null);
          throw new Error(result?.error || 'CloudConvert gagal mengonversi file.');
        }
        const blob = await response.blob();
        const url = URL.createObjectURL(blob);
        const name = `${file.name.replace(/\.[^.]+$/, '')}.${targetFormat}`;
        setDownload({ name, url, warnings: [] });
        const quotaResponse = await fetch('/api/cloudconvert/quota');
        if (quotaResponse.ok) {
          const quota = await quotaResponse.json();
          if (Number.isFinite(quota?.credits)) setCloudQuota(quota.credits);
        }
      } else {
        const result = await convertDocument(file, targetFormat, mode);
        const url = URL.createObjectURL(result.blob);
        setDownload({ name: result.fileName, url, warnings: result.warnings });
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Konversi gagal. Periksa file lalu coba lagi.');
    } finally {
      setBusy(false);
    }
  };

  const spreadsheetTarget = targetFormat === 'xlsx' || targetFormat === 'csv';
  const targetDisabled = (format: ConversionFormat) => (
    format === sourceFormat && !(format === 'xlsx' && file?.name.toLowerCase().endsWith('.xls'))
  );

  return (
    <section className="mx-auto max-w-none space-y-8">
      <header>
        <h1 className="text-3xl font-bold tracking-tight text-gray-900 sm:text-4xl lg:text-5xl">Konversi Dokumen</h1>
        <p className="mt-3 text-base leading-7 text-gray-500 sm:text-lg lg:text-xl">
          Ubah PDF, Word, Excel/CSV, PowerPoint, dan gambar ke format lain. File tetap di perangkat, kecuali saat kamu memilih konversi editable dengan OCR.
        </p>
      </header>

      <div className="space-y-6 rounded-3xl border border-gray-200 bg-white p-5 shadow-md shadow-slate-900/5 sm:p-8 lg:p-12">
        <div
          onDragOver={(event) => {
            event.preventDefault();
            if (!busy) setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(event) => {
            event.preventDefault();
            setDragging(false);
            if (!busy) selectFile(event.dataTransfer.files[0]);
          }}
          className={`rounded-2xl border-2 border-dashed px-5 py-12 text-center transition sm:py-16 lg:py-20 ${
            dragging ? 'border-blue-500 bg-blue-50' : 'border-gray-300 bg-slate-50'
          }`}
        >
          <label className="block cursor-pointer">
            <span className="text-base font-semibold text-gray-800 sm:text-lg lg:text-xl">
              {file ? file.name : 'Seret file ke sini atau pilih dari perangkat'}
            </span>
            <span className="mt-2 block text-sm text-gray-500 sm:text-base">
          PDF, DOCX, XLSX, CSV, PPTX, JPG, PNG, atau WebP · Maksimal 50 MB
            </span>
            <input
              type="file"
              accept={ACCEPTED_FORMATS}
              disabled={busy}
              onChange={(event) => selectFile(event.target.files?.[0])}
              className="sr-only"
            />
          </label>
          {file && <p className="mt-4 text-sm text-gray-500">
            {FORMAT_LABELS[sourceFormat === 'image' ? 'png' : sourceFormat ?? 'pdf']} · {formatBytes(file.size)}
          </p>}
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <label className="space-y-2 text-sm font-semibold text-gray-600 sm:text-base">
            Format hasil
            <select
              value={targetFormat}
              onChange={(event) => {
                const next = event.target.value as ConversionFormat;
                setTargetFormat(next);
                if (next === 'xlsx' || next === 'csv') setMode('editable');
                else if (next === 'png') setMode('visual');
              }}
              disabled={busy}
              className="w-full rounded-xl border border-gray-200 bg-white px-4 py-4 text-base font-normal text-gray-800 sm:text-lg"
            >
              {(Object.keys(FORMAT_LABELS) as ConversionFormat[]).map((format) => (
                <option key={format} value={format} disabled={targetDisabled(format)}>
                  {FORMAT_LABELS[format]}
                  {(sourceFormat === 'image' || sourceFormat === 'pdf') && (format === 'xlsx' || format === 'csv') ? ' — OCR bila diperlukan' : ''}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-2 text-sm font-semibold text-gray-600 sm:text-base">
            Cara konversi
            <select
              value={mode}
              onChange={(event) => setMode(event.target.value as ConversionMode)}
              disabled={busy || useCloudConvert || spreadsheetTarget || targetFormat === 'png'}
              className="w-full rounded-xl border border-gray-200 bg-white px-4 py-4 text-base font-normal text-gray-800 disabled:bg-gray-100 sm:text-lg"
            >
              <option value="editable">Teks dan tabel editable</option>
              <option value="visual">Pertahankan tampilan halaman (1:1)</option>
            </select>
          </label>
        </div>

        <div className="rounded-2xl border border-blue-100 bg-blue-50 p-4 text-sm leading-7 text-blue-900 sm:p-6 sm:text-base">
          <strong className="font-semibold">Pilih mode sesuai kebutuhan.</strong> Mode visual menjaga tampilan halaman sumber sedekat mungkin dengan 1:1,
          tetapi teks di dalam hasil berupa gambar. Mode editable mempertahankan teks dan tabel agar bisa disunting; tata letak kompleks dapat berubah.
          Untuk gambar atau PDF scan, teks editable dibaca melalui OCR API dan file dikirim ke layanan tersebut. Batas OCR saat ini 1 MB; mode visual tidak mengirim file untuk OCR.
        </div>

        <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-gray-200 px-4 py-3 text-sm text-gray-700">
          <input type="checkbox" checked={useCloudConvert} onChange={(event) => setUseCloudConvert(event.target.checked)} disabled={busy} className="mt-1 size-4 accent-blue-600" />
          <span><strong>Konversi dengan CloudConvert</strong><span className="block text-gray-500">{cloudQuota === null ? 'Sisa kuota: —' : `Sisa kuota: ${cloudQuota} kredit`}</span></span>
        </label>

        {error && <p className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700" role="alert">{error}</p>}

        {download && (
          <div className="space-y-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800" role="status">
            <p>Konversi selesai.</p>
            <a href={download.url} download={download.name} className="font-semibold underline underline-offset-2">
              Unduh {download.name}
            </a>
            {download.warnings.map((warning) => (
              <p key={warning} className="text-xs text-amber-800">{warning}</p>
            ))}
          </div>
        )}

        <button
          type="button"
          onClick={convert}
          disabled={!file || !sourceFormat || busy || targetDisabled(targetFormat)}
          className="w-full rounded-2xl bg-blue-600 px-5 py-5 text-lg font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50 sm:text-xl"
        >
          {busy ? 'Sedang mengonversi…' : `Konversi ke ${FORMAT_LABELS[targetFormat]}`}
        </button>
      </div>
    </section>
  );
}
