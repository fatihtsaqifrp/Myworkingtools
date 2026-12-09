import { parseWorkbook } from '../utils/smart-mailing/workbook.ts';

self.onmessage = ({ data }: MessageEvent<{ bytes: ArrayBuffer; file: string }>) => {
  try { self.postMessage({ result: parseWorkbook(data.bytes, data.file) }); }
  catch (error) { self.postMessage({ error: error instanceof Error ? error.message : String(error) }); }
};
