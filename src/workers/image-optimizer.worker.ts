import { optimizeImages, type ImageJobMessage } from '../utils/optimize-images';

self.onmessage = async ({ data }: MessageEvent<ImageJobMessage>) => {
  try {
    const outputs = await optimizeImages(data, (current, total, detail) => {
      self.postMessage({ type: 'progress', current, total, detail });
    });
    self.postMessage({ type: 'done', total: outputs.length, outputs }, { transfer: outputs.map((output) => output.buffer) });
  } catch (error) {
    self.postMessage({
      type: 'error',
      error: error instanceof Error ? error.message : 'Optimasi gambar gagal.',
    });
  }
};
