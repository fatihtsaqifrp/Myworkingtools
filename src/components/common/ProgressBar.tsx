import type { ProcessTelemetry } from '../../types';
import { LoaderCircle } from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';

interface ProgressBarProps {
  telemetry: ProcessTelemetry;
  onCancel: () => void;
  title?: string;
}

export function ProgressBar({ telemetry, onCancel, title }: ProgressBarProps) {
  const { language, t } = useLanguage();
  const { current, total, pagesProcessed, currentFileName, speedPagesPerSec, elapsedSeconds, etaSeconds } =
    telemetry;

  const percent = total > 0 ? Math.min(100, Math.round((current / total) * 100)) : 0;

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60);
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  return (
    <div className="processing-progress space-y-3 rounded-xl border border-blue-200 bg-blue-50/50 p-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <LoaderCircle size={15} aria-hidden="true" className="animate-spin text-blue-700" />
          <h4 className="text-xs font-bold text-blue-900">{title ?? t.processing}</h4>
        </div>

        <button
          type="button"
          onClick={onCancel}
          className="rounded-md border border-red-200 bg-white px-2.5 py-1 text-xs font-semibold text-red-600 hover:bg-red-50"
        >
          {t.cancel}
        </button>
      </div>

      {/* Progress Track */}
      <div role="progressbar" aria-label={title ?? t.processing} aria-valuenow={percent} className="h-2 overflow-hidden rounded-full bg-blue-200/60">
        <div
          className="h-full bg-blue-600 transition-all duration-200 ease-out"
          style={{ width: `${percent}%` }}
        />
      </div>

      {/* Telemetry Stats */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-blue-900">
        <span>
          {language === 'id' ? 'Memproses' : 'Processing'} <strong>{current.toLocaleString(language === 'id' ? 'id-ID' : 'en-US')}</strong> {language === 'id' ? 'dari' : 'of'}{' '}
          <strong>{total.toLocaleString(language === 'id' ? 'id-ID' : 'en-US')}</strong> ({percent}%)
        </span>

        <div className="flex items-center gap-3 text-[11px] text-blue-700">
          <span>{t.duration}: {formatTime(elapsedSeconds)}</span>
          {speedPagesPerSec > 0 && <span>{t.speed}: {speedPagesPerSec.toFixed(0)} {language === 'id' ? 'hal/dtk' : 'pg/s'}</span>}
          {etaSeconds && etaSeconds > 0 && <span>{t.remaining}: ~{formatTime(etaSeconds)}</span>}
        </div>
      </div>

      {/* Current File */}
      {currentFileName && (
        <p className="truncate text-[11px] text-gray-500" title={currentFileName}>
          File: {currentFileName}
        </p>
      )}
    </div>
  );
}
