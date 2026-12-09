import type { OfficeOutput } from '../components/tools/office/useOfficeWorker';

export interface ImageJobMessage {
  files: File[];
  maxDimension: number;
  quality: number;
  watermarkText: string;
  watermarkLogo: File | null;
}

type DecodedImage = { source: CanvasImageSource; width: number; height: number; release: () => void };

async function decode(file: Blob): Promise<DecodedImage> {
  if (typeof document === 'undefined') {
    const bitmap = await createImageBitmap(file);
    return { source: bitmap, width: bitmap.width, height: bitmap.height, release: () => bitmap.close() };
  }
  const url = URL.createObjectURL(file);
  const image = new Image();
  try {
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(new Error('Gambar tidak dapat dibuka.'));
      image.src = url;
    });
    return { source: image, width: image.naturalWidth, height: image.naturalHeight, release: () => {
      image.removeAttribute('src');
      URL.revokeObjectURL(url);
    } };
  } catch (error) {
    URL.revokeObjectURL(url);
    throw error;
  }
}

function createCanvas(width: number, height: number) {
  if (typeof document === 'undefined') return new OffscreenCanvas(width, height);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

export async function optimizeImages(
  { files, maxDimension, quality, watermarkText, watermarkLogo }: ImageJobMessage,
  progress: (current: number, total: number, detail: string) => void,
  signal?: AbortSignal,
): Promise<OfficeOutput[]> {
  const megabyte = 1024 * 1024;
  if (!files.length) throw new Error('Pilih setidaknya satu gambar.');
  if (files.length > 100) throw new Error('Maksimal 100 gambar per batch.');
  if (files.some((file) => file.size > 50 * megabyte)) throw new Error('Maksimal ukuran setiap gambar adalah 50 MB.');
  if (watermarkLogo && watermarkLogo.size > 50 * megabyte) throw new Error('Ukuran maksimal logo watermark adalah 50 MB.');
  if (files.reduce((total, file) => total + file.size, watermarkLogo?.size ?? 0) > 500 * megabyte) {
    throw new Error('Total ukuran gambar dan logo maksimal 500 MB per batch.');
  }

  const outputs: OfficeOutput[] = [];
  const logo = watermarkLogo && await decode(watermarkLogo);
  // Touch devices and the main-thread fallback use a smaller canvas budget.
  const portable = typeof document !== 'undefined' || /Android|iP(?:hone|ad|od)|Mobile/.test(navigator.userAgent);
  const pixelBudget = portable ? 16_000_000 : 64_000_000;
  const edgeLimit = portable ? Math.min(maxDimension, 4096) : maxDimension;
  try {
    for (const [index, file] of files.entries()) {
      signal?.throwIfAborted();
      const extension = file.name.split('.').pop()?.toLowerCase();
      const format = extension === 'jpg' || extension === 'jpeg' ? 'image/jpeg'
        : extension === 'png' ? 'image/png' : extension === 'webp' ? 'image/webp' : null;
      if (!format) throw new Error(`${file.name}: pilih gambar JPG, PNG, atau WebP.`);
      progress(index, files.length, `Mengoptimalkan ${file.name}`);
      // Some mobile file pickers leave the MIME type blank or return a generic type.
      const image = await decode(file.slice(0, file.size, format));
      let canvas: ReturnType<typeof createCanvas> | undefined;
      try {
        signal?.throwIfAborted();
        const scale = Math.min(1, edgeLimit / Math.max(image.width, image.height), Math.sqrt(pixelBudget / (image.width * image.height)));
        canvas = createCanvas(Math.max(1, Math.floor(image.width * scale)), Math.max(1, Math.floor(image.height * scale)));
        const context = canvas.getContext('2d');
        if (!context) throw new Error('Kanvas gambar tidak tersedia.');
        if (format === 'image/jpeg') {
          context.fillStyle = '#ffffff';
          context.fillRect(0, 0, canvas.width, canvas.height);
        }
        context.drawImage(image.source, 0, 0, canvas.width, canvas.height);

        if (watermarkText.trim()) {
          const fontSize = Math.max(18, Math.round(canvas.width * 0.035));
          context.save();
          context.globalAlpha = 0.62;
          context.fillStyle = '#ffffff';
          context.strokeStyle = '#111827';
          context.lineWidth = Math.max(2, fontSize * 0.08);
          context.font = `600 ${fontSize}px system-ui, sans-serif`;
          context.textAlign = 'right';
          context.textBaseline = 'bottom';
          const text = watermarkText.trim().slice(0, 120);
          const x = canvas.width - fontSize * 0.65;
          const y = canvas.height - fontSize * 0.65;
          context.strokeText(text, x, y);
          context.fillText(text, x, y);
          context.restore();
        }

        if (logo) {
          const maxWidth = canvas.width * 0.2;
          const scale = Math.min(maxWidth / logo.width, 1);
          const width = logo.width * scale;
          const height = logo.height * scale;
          context.globalAlpha = 0.85;
          context.drawImage(logo.source, canvas.width - width - 18, 18, width, height);
        }

        const target = canvas;
        const blob = 'convertToBlob' in target
          ? await target.convertToBlob({ type: format, quality })
          : await new Promise<Blob | null>((resolve) => target.toBlob(resolve, format, quality));
        signal?.throwIfAborted();
        let buffer: ArrayBuffer;
        if (blob?.type === format) buffer = await blob.arrayBuffer();
        else if (format === 'image/webp') {
          const { encodeWebp } = await import('./webp-encoder');
          signal?.throwIfAborted();
          buffer = await encodeWebp(context.getImageData(0, 0, canvas.width, canvas.height), quality);
        } else throw new Error(`${file.name}: browser tidak bisa menyimpan gambar.`);

        signal?.throwIfAborted();
        const name = file.name.replace(/\.[^.]+$/, '').replace(/[\\/:*?"<>|]+/g, '_').slice(0, 100) || 'image';
        outputs.push({ name: `${String(index + 1).padStart(3, '0')}_${name}_compressed.${extension}`, mimeType: format, buffer });
      } finally {
        image.release();
        if (canvas) canvas.width = canvas.height = 0;
      }
      progress(index + 1, files.length, `Selesai ${file.name}`);
    }
    return outputs;
  } finally {
    logo?.release();
  }
}
