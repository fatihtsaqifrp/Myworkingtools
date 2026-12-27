import { Buffer } from 'node:buffer';

export const MAX_SCAN_BYTES = 4 * 1024 * 1024;

export function scanCapabilities() {
  return { unlimited: Boolean(process.env.UNLIMITED_OCR_URL), space: Boolean(process.env.OCR_SPACE_API_KEY) };
}

export async function parseScan(form) {
  const url = process.env.UNLIMITED_OCR_URL;
  const fail = (status, error) => ({ status, body: { error } });
  if (!url) return fail(503, 'Server Unlimited-OCR belum dikonfigurasi.');
  const pages = form.getAll('file');
  if (!pages.length || pages.length > 8 || pages.some(p => !p.size)) {
    return fail(400, 'Pilih 1–8 halaman scan.');
  }
  if (pages.reduce((sum, p) => sum + p.size, 0) > MAX_SCAN_BYTES) {
    return fail(413, 'Total gambar halaman melebihi 4 MB.');
  }

  const multi = pages.length > 1;
  const content = [{ type: 'text', text: '<image>'.repeat(pages.length) + (multi ? 'Multi page parsing.' : 'document parsing.') }];
  for (const page of pages) {
    const bytes = Buffer.from(await page.arrayBuffer());
    const jpeg = bytes.subarray(0, 3).toString('hex') === 'ffd8ff';
    const png = bytes.subarray(0, 8).toString('hex') === '89504e470d0a1a0a';
    if (!jpeg && !png) return fail(415, 'Unlimited-OCR menerima gambar JPEG atau PNG.');
    const data = `data:image/${jpeg ? 'jpeg' : 'png'};base64,${bytes.toString('base64')}`;
    content.push({ type: 'image_url', image_url: { url: data } });
  }

  const headers = { 'Content-Type': 'application/json' };
  if (process.env.UNLIMITED_OCR_API_KEY) headers.Authorization = `Bearer ${process.env.UNLIMITED_OCR_API_KEY}`;
  const start = Date.now();
  try {
    const response = await fetch(url, {
      method: 'POST', headers, redirect: 'error', signal: AbortSignal.timeout(120_000),
      body: JSON.stringify({
        model: 'baidu/Unlimited-OCR', messages: [{ role: 'user', content }],
        temperature: 0, max_tokens: 8192 * pages.length, skip_special_tokens: false,
        vllm_xargs: { ngram_size: 35, window_size: multi ? 1024 : 128 },
      }),
    });
    if (!response.ok) return fail(502, 'Unlimited-OCR gagal memproses dokumen.');
    const choice = (await response.json())?.choices?.[0];
    if (choice?.finish_reason === 'length') return fail(422, 'Hasil terpotong. Coba kurangi jumlah halaman.');
    const raw = choice?.message?.content;
    const text = typeof raw === 'string' ? raw
      .replace(/<\|det\|>[\s\S]*?<\|\/det\|>/g, '')
      .replace(/<\|\/?ref\|>|<\|endoftext\|>/g, '')
      .replaceAll('<PAGE>', '\n\n').trim() : '';
    if (!text) return fail(422, 'Unlimited-OCR tidak menemukan teks.');
    return { status: 200, body: { text, processingTimeMs: Date.now() - start } };
  } catch (error) {
    return error.name === 'TimeoutError' ? fail(504, 'Unlimited-OCR terlalu lama merespons.')
      : fail(502, 'Respons server Unlimited-OCR tidak tersedia.');
  }
}
