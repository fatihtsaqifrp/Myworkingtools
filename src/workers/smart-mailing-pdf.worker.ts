import { generatePdf } from '../utils/smart-mailing/pdf.ts';
import type { AssetStore } from '../utils/smart-mailing/assets.ts';
import type { JobSnapshot } from '../utils/smart-mailing/model.ts';

self.onmessage = async ({ data }: MessageEvent<{ snapshot: JobSnapshot; assets: AssetStore; english: boolean }>) => {
  try {
    const result = await generatePdf(data.snapshot, data.assets, {
      english: data.english,
      loadUnicodeFont: async () => {
        const response = await fetch('/fonts/smart-mailing/NotoSans-Regular.ttf');
        if (!response.ok) throw new Error('Noto Sans is unavailable.');
        return response.arrayBuffer();
      },
      progress: (completed, total) => self.postMessage({ completed, total }),
    });
    self.postMessage({ result }, { transfer: result.bytes ? [result.bytes.buffer as ArrayBuffer] : [] });
  } catch (error) {
    self.postMessage({ error: error instanceof Error ? error.message : String(error) });
  }
};
