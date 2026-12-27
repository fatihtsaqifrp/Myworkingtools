import type { NormalizedPipelineConfig, OcrResult } from '@paddleocr/paddleocr-js';
import detection from '../assets/ocr/PP-OCRv5_mobile_det.tar?url';
import recognition from '../assets/ocr/latin_PP-OCRv5_mobile_rec.tar?url';

export async function readLocalFiles(files: File[], signal: AbortSignal, progress: (message: string) => void) {
  signal.throwIfAborted();
  progress('Memuat PaddleOCR di perangkat…');
  const absolute = (url: string) => new URL(url, location.origin).href;
  // Use the pinned SDK's worker protocol directly. Importing its main entry
  // also starts OpenCV on the page, which would require relaxing the page CSP.
  const worker = new Worker('/assets/paddle-ort-1.24.3/paddle-0.4.2.js', { type: 'module' });
  const pipelineConfig: NormalizedPipelineConfig = {
    pipelineName: 'OCR', raw: {}, warnings: [], unsupportedFeatures: [],
    modelSelection: {
      textDetectionModelName: 'PP-OCRv5_mobile_det',
      textRecognitionModelName: 'latin_PP-OCRv5_mobile_rec',
    },
    assets: { det: { url: absolute(detection) }, rec: { url: absolute(recognition) } },
    runtimeDefaults: { text_det_limit_type: 'max', text_det_limit_side_len: 1280 },
    pipelineBatchSize: 1, textDetectionBatchSize: 1, textRecognitionBatchSize: 6,
  };
  let requestId = 0;
  // One request at a time keeps memory bounded on phones.
  function request<T>(type: 'init' | 'predict', payload: unknown, transfer: Transferable[] = []) {
    signal.throwIfAborted();
    const id = ++requestId;
    let abort: () => void;
    return new Promise<T>((resolve, reject) => {
      abort = () => reject(signal.reason);
      signal.addEventListener('abort', abort, { once: true });
      worker.onerror = () => reject(new Error('Gagal memuat PaddleOCR di browser ini.'));
      worker.onmessage = ({ data }) => {
        if (data.kind !== 'worker-transport-response' || data.requestId !== id) return;
        if (data.status === 'success') resolve(data.payload);
        else reject(new Error('PaddleOCR gagal memproses dokumen. Periksa koneksi atau coba file lain.'));
      };
      worker.postMessage({ kind: 'worker-transport-request', requestId: id, type, payload }, transfer);
    }).finally(() => signal.removeEventListener('abort', abort));
  }
  try {
    await request('init', { options: {
      pipelineConfig,
      ortOptions: { backend: 'wasm', numThreads: 1, wasmPaths: absolute('/assets/paddle-ort-1.24.3/') },
    } });
    const read = async (image: Blob, label: string) => {
      signal.throwIfAborted();
      progress(label);
      const imageBitmap = await createImageBitmap(image);
      if (signal.aborted) imageBitmap.close();
      const [result] = await request<OcrResult[]>('predict', {
        sources: [{ kind: 'imageBitmap', imageBitmap }],
      }, [imageBitmap]);
      signal.throwIfAborted();
      return result.items.map(item => item.text.trim()).filter(Boolean).join('\n');
    };
    const results: string[] = [];
    for (const file of files) {
      signal.throwIfAborted();
      if (file.type === 'application/pdf' || /\.pdf$/i.test(file.name)) {
        const { pdfjsLib, renderPageToDataUrl } = await import('./pdfjs-config');
        const task = pdfjsLib.getDocument({ data: await file.arrayBuffer() });
        try {
          const pdf = await task.promise;
          for (let i = 1; i <= pdf.numPages; i++) {
            signal.throwIfAborted();
            const page = await pdf.getPage(i);
            const { width, height } = page.getViewport({ scale: 1 });
            const { blob } = await renderPageToDataUrl(pdf, i, 2000 / Math.max(width, height), 0.92, 'blob');
            results.push(await read(blob, `Halaman ${i}/${pdf.numPages}`));
            page.cleanup();
          }
        } finally {
          await task.destroy();
        }
      } else {
        results.push(await read(file, `Gambar ${results.length + 1}/${files.length}`));
      }
    }
    if (!results.some(Boolean)) throw new Error('Teks tidak terdeteksi. Coba gambar yang lebih jelas.');
    return results;
  } finally {
    worker.terminate();
  }
}
