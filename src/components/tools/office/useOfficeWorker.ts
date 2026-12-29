import { useCallback, useEffect, useRef, useState } from 'react';
import { formatBytes, formatDuration } from '../../../utils/natural-sort';

export interface OfficeOutput {
  name: string;
  mimeType: string;
  buffer: ArrayBuffer;
}

interface OfficeWorkerMessage {
  type: 'progress' | 'retry' | 'inspect' | 'done' | 'error';
  current?: number;
  total?: number;
  detail?: string;
  outputs?: OfficeOutput[];
  error?: string;
  columns?: string[];
}

type Download = { name: string; url: string };
type Progress = (current: number, total: number | undefined, detail: string) => void;
type RunOptions = {
  manualDownload?: boolean;
  retryMessage?: unknown;
  fallback?: (progress: Progress, signal: AbortSignal) => Promise<OfficeOutput[]>;
};

export interface OfficeJobStatus {
  busy: boolean;
  current: number;
  total: number;
  detail: string;
  rate: number;
  elapsedSeconds: number;
  finished: boolean;
  error: string | null;
  outputBytes: number;
  outputCount: number;
  columns: string[];
  downloads: Download[];
  automaticDownload: boolean;
}

const initialStatus: OfficeJobStatus = {
  busy: false,
  current: 0,
  total: 0,
  detail: '',
  rate: 0,
  elapsedSeconds: 0,
  finished: false,
  error: null,
  outputBytes: 0,
  outputCount: 0,
  columns: [],
  downloads: [],
  automaticDownload: false,
};

function downloadOutput(output: OfficeOutput, triggerDownload: boolean): Download {
  const blob = new Blob([output.buffer], { type: output.mimeType });
  const url = URL.createObjectURL(blob);
  if (triggerDownload) {
    const link = document.createElement('a');
    link.href = url;
    link.download = output.name;
    document.body.append(link);
    link.click();
    link.remove();
  }
  return { name: output.name, url };
}

export function useOfficeWorker() {
  const workerRef = useRef<Worker | null>(null);
  const jobRef = useRef<AbortController | null>(null);
  const startTimeRef = useRef(0);
  const downloadURLsRef = useRef<string[]>([]);
  const [status, setStatus] = useState<OfficeJobStatus>(initialStatus);

  const stop = useCallback(() => {
    jobRef.current?.abort();
    workerRef.current?.terminate();
    workerRef.current = null;
    setStatus((current) => ({ ...current, busy: false, detail: 'Proses dibatalkan.' }));
  }, []);

  const run = useCallback(
    (createWorker: () => Worker, message: unknown, transfer: Transferable[] = [], options: RunOptions = {}) => {
      jobRef.current?.abort();
      const job = new AbortController();
      jobRef.current = job;
      workerRef.current?.terminate();
      workerRef.current = null;
      downloadURLsRef.current.forEach((url) => URL.revokeObjectURL(url));
      downloadURLsRef.current = [];
      startTimeRef.current = performance.now();
      setStatus({ ...initialStatus, busy: true, detail: 'Menyiapkan proses...' });

      const elapsed = () => (performance.now() - startTimeRef.current) / 1000;
      const reportProgress: Progress = (current, total, detail) => {
        if (job.signal.aborted) return;
        const elapsedSeconds = elapsed();
        setStatus((previous) => ({
          ...previous,
          current,
          total: total ?? previous.total,
          detail,
          rate: elapsedSeconds > 0 ? current / elapsedSeconds : 0,
          elapsedSeconds,
        }));
      };

      const complete = (outputs: OfficeOutput[], total: number) => {
        if (job.signal.aborted) return;
        const elapsedSeconds = elapsed();
        const automaticDownload = outputs.length === 1 && !options.manualDownload;
        const downloads = outputs.map((output) => downloadOutput(output, automaticDownload));
        downloadURLsRef.current = downloads.map((download) => download.url);
        setStatus({
          ...initialStatus,
          current: total,
          total,
          detail: automaticDownload ? 'Selesai. Unduhan dimulai otomatis.' : 'Selesai. File siap diunduh.',
          rate: elapsedSeconds > 0 ? total / elapsedSeconds : 0,
          elapsedSeconds,
          finished: true,
          outputBytes: outputs.reduce((bytes, output) => bytes + output.buffer.byteLength, 0),
          outputCount: outputs.length,
          downloads,
          automaticDownload,
        });
      };

      const fail = (error: string) => {
        if (job.signal.aborted) return;
        setStatus((previous) => ({ ...previous, busy: false, elapsedSeconds: elapsed(), error }));
      };

      let worker: Worker | undefined;
      const finish = () => {
        worker?.terminate();
        if (workerRef.current === worker) workerRef.current = null;
      };

      const recover = (error: string) => {
        finish();
        if (job.signal.aborted) return;
        if (!options.fallback) {
          fail(error);
          return;
        }
        reportProgress(0, 0, 'Menyiapkan mode kompatibilitas...');
        void options.fallback(reportProgress, job.signal).then(
          (outputs) => complete(outputs, outputs.length),
          (reason) => fail(reason instanceof Error ? reason.message : error),
        );
      };

      const startWorker = (payload: unknown, retry: boolean) => {
        worker = createWorker();
        workerRef.current = worker;
        worker.onmessage = (event: MessageEvent<OfficeWorkerMessage>) => {
          if (job.signal.aborted) return;
          const result = event.data;
          if (result.type === 'retry') {
            if (retry || !options.retryMessage) return recover('Mode kompatibilitas gagal dimulai.');
            finish();
            reportProgress(0, 100, 'GPU tidak kompatibel. Memulai ulang dengan CPU…');
            try { startWorker(options.retryMessage, true); }
            catch { recover('Mode kompatibilitas gagal dimulai.'); }
          } else if (result.type === 'progress') {
            reportProgress(result.current ?? 0, result.total, result.detail ?? 'Sedang memproses...');
          } else if (result.type === 'inspect') {
            finish();
            setStatus((previous) => ({
              ...previous,
              busy: false,
              detail: result.detail ?? 'Kolom siap dipilih.',
              columns: result.columns ?? [],
            }));
          } else if (result.type === 'error') {
            recover(result.error || 'Proses gagal. Periksa file lalu coba kembali.');
          } else if (result.type === 'done') {
            finish();
            complete(result.outputs ?? [], result.total ?? result.current ?? 1);
          }
        };
        worker.onerror = (event) => {
          event.preventDefault();
          recover(event.message || 'Worker gagal dijalankan. Muat ulang halaman dan coba kembali.');
        };
        worker.onmessageerror = () => recover('Hasil worker tidak dapat dibaca.');
        worker.postMessage(payload, retry ? [] : transfer);
      };
      try {
        startWorker(message, false);
      } catch (error) {
        recover(error instanceof Error ? error.message : 'Tidak dapat memulai proses.');
      }
    },
    []
  );

  useEffect(() => () => {
    jobRef.current?.abort();
    workerRef.current?.terminate();
    workerRef.current = null;
    downloadURLsRef.current.forEach((url) => URL.revokeObjectURL(url));
    downloadURLsRef.current = [];
  }, []);

  useEffect(() => {
    if (!status.busy) return;
    const interval = window.setInterval(() => {
      setStatus((current) => current.busy
        ? { ...current, elapsedSeconds: (performance.now() - startTimeRef.current) / 1000 }
        : current);
    }, 500);
    return () => window.clearInterval(interval);
  }, [status.busy]);

  const statusText = status.finished
    ? `Selesai dalam ${formatDuration(status.elapsedSeconds)} · ${status.outputCount} file · ${formatBytes(status.outputBytes)}`
    : status.busy
      ? `${status.detail}${status.rate > 0 ? ` · ${status.rate.toFixed(1)}/dtk` : ''} · ${formatDuration(status.elapsedSeconds)}`
      : '';

  return { status, statusText, run, stop };
}
