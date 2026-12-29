import type { FormEvent, ReactNode } from 'react';
import { LoaderCircle } from 'lucide-react';
import type { OfficeJobStatus } from './useOfficeWorker';
import { formatDuration } from '../../../utils/natural-sort';

interface OfficeToolFrameProps {
  title: string;
  description: string;
  actionLabel: string;
  actionDisabled?: boolean;
  status: OfficeJobStatus;
  onSubmit: () => void;
  onCancel: () => void;
  children: ReactNode;
  imageResults?: boolean;
}

export function OfficeToolFrame({
  title,
  description,
  actionLabel,
  actionDisabled,
  status,
  onSubmit,
  onCancel,
  children,
  imageResults,
}: OfficeToolFrameProps) {
  const progress = status.total > 0 ? Math.min(100, Math.round((status.current / status.total) * 100)) : 0;

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!status.busy && !actionDisabled) onSubmit();
  };

  return (
    <section className="mx-auto max-w-4xl space-y-5">
      <header className="flex items-start justify-between gap-3">
        <div><h1 className="text-xl font-bold text-gray-900 sm:text-2xl">{title}</h1>
        <p className="mt-1 text-sm leading-6 text-gray-500">{description}</p></div>
        <span className="shrink-0 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[10px] font-semibold text-emerald-800">{status.busy ? 'Memproses' : status.error ? 'Perlu perhatian' : 'Siap'}</span>
      </header>

      <form onSubmit={handleSubmit} className="space-y-4 rounded-2xl border border-gray-200 bg-white p-4 shadow-sm sm:p-6">
        <fieldset disabled={status.busy} className="min-w-0 space-y-4 disabled:opacity-70">
          {children}
          <button
            type="submit"
            disabled={actionDisabled}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white transition-all duration-200 hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {status.busy && <LoaderCircle aria-hidden="true" size={16} className="animate-spin"/>}{status.busy ? status.detail || 'Sedang memproses…' : actionLabel}
          </button>
        </fieldset>

        {status.busy && (
          <div className="space-y-2 rounded-xl border border-blue-100 bg-blue-50 p-4" role="status" aria-live="polite">
            <div className="flex items-center justify-between gap-3 text-xs font-medium text-blue-900">
              <span className="truncate">{status.detail}</span>
              <span>{progress}%</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-blue-100">
              <div className="h-full rounded-full bg-blue-600 transition-[width] duration-300" style={{ width: `${progress}%` }} />
            </div>
            <div className="flex items-center justify-between text-[11px] text-blue-700">
              <span>{status.current}/{status.total || '—'} · {status.rate.toFixed(1)}/dtk</span>
              <span>{formatDuration(status.elapsedSeconds)}</span>
            </div>
            <button type="button" onClick={onCancel} className="text-xs font-semibold text-red-600 hover:underline">
              Batalkan
            </button>
          </div>
        )}

        {status.finished && (
          <div className="space-y-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800" role="status">
            <p>
              Selesai dalam <strong>{formatDuration(status.elapsedSeconds)}</strong>.{' '}
              {status.automaticDownload
                ? 'Unduhan dimulai otomatis.'
                : status.outputCount === 1
                  ? 'File siap disimpan.'
                  : `${status.outputCount} file siap diunduh satu per satu.`}
            </p>
            {status.downloads.map((download) => (
              <div key={download.url}>
                <a href={download.url} download={download.name} className="block break-all font-semibold underline underline-offset-2">
                  Unduh {download.name}
                </a>
                {imageResults && (
                  <a href={download.url} target="_blank" rel="noopener" className="inline-block py-2 text-xs font-semibold underline underline-offset-2">
                    Buka gambar untuk disimpan
                  </a>
                )}
              </div>
            ))}
          </div>
        )}

        {status.error && (
          <p className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700" role="alert">
            Proses gagal: {status.error}
          </p>
        )}
      </form>
    </section>
  );
}
