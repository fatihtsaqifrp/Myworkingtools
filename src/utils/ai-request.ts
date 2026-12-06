type ApiPayload = { jobId?: string; status?: 'processing' | 'done' | 'failed' | 'cancelled'; text?: string; error?: string; retryAfter?: number };

async function readPayload(response: Response): Promise<ApiPayload> {
  const raw = await response.text();
  try { return JSON.parse(raw) as ApiPayload; }
  catch {
    if (raw.trimStart().startsWith('<')) {
      throw new Error(`Server mengirim halaman HTML, bukan respons API (HTTP ${response.status}). Tunggu deployment Render selesai lalu muat ulang halaman.`);
    }
    throw new Error(`Server mengirim respons API yang tidak valid (HTTP ${response.status}).`);
  }
}

function pause(ms: number, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    if (signal.aborted) return reject(new DOMException('Proses dibatalkan.', 'AbortError'));
    const timer = window.setTimeout(() => { signal.removeEventListener('abort', cancel); resolve(); }, ms);
    const cancel = () => { window.clearTimeout(timer); reject(new DOMException('Proses dibatalkan.', 'AbortError')); };
    signal.addEventListener('abort', cancel, { once: true });
  });
}

export async function requestAi(path: string, body: unknown, signal: AbortSignal) {
  let jobId = '';
  try {
    const start = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal, body: JSON.stringify(body) });
    const started = await readPayload(start);
    if (!start.ok) throw new Error(`${start.status} ${started.error ?? 'Permintaan AI gagal.'}`.trim());
    jobId = started.jobId ?? '';
    if (!jobId) {
      if (!started.text) throw new Error('Server tidak memberikan ID pekerjaan atau jawaban AI.');
      return started.text;
    }

    while (!signal.aborted) {
      await pause(1200, signal);
      const response = await fetch(`/api/ai/jobs/${encodeURIComponent(jobId)}`, { signal });
      const payload = await readPayload(response);
      if (!response.ok) throw new Error(`${response.status} ${payload.error ?? 'Status pekerjaan AI gagal dibaca.'}`.trim());
      if (payload.status === 'done' && payload.text) return payload.text;
      if (payload.status === 'failed' || payload.status === 'cancelled') {
        const retryHint = payload.retryAfter ? ` Coba lagi dalam ${payload.retryAfter} detik.` : '';
        throw new Error(`${payload.error ?? 'Pekerjaan AI tidak selesai.'}${retryHint}`);
      }
    }
    throw new DOMException('Proses dibatalkan.', 'AbortError');
  } catch (error) {
    if (signal.aborted && jobId) {
      void fetch(`/api/ai/jobs/${encodeURIComponent(jobId)}/cancel`, { method: 'POST' }).catch(() => undefined);
    }
    throw error;
  }
}
