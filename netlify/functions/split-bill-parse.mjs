import { parseReceiptTextWithGemini, parseReceiptWithGemini } from '../../server/gemini-receipt.mjs';

const MAX_REQUEST_BYTES = 4 * 1024 * 1024 + 128 * 1024;
const requestsByIp = new Map();

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });
}

function sameOrigin(request) {
  const origin = request.headers.get('origin');
  if (!origin) return false;
  try { return new URL(origin).host === request.headers.get('host'); }
  catch { return false; }
}

function rateLimited(ip) {
  const now = Date.now();
  const recent = (requestsByIp.get(ip) ?? []).filter((time) => now - time < 60_000);
  if (recent.length >= 5) { requestsByIp.set(ip, recent); return true; }
  recent.push(now);
  requestsByIp.set(ip, recent);
  return false;
}

export default async (request, context) => {
  if (request.method !== 'POST') return jsonResponse({ error: 'Metode request tidak didukung.' }, 405);
  if (!sameOrigin(request)) return jsonResponse({ error: 'Request harus berasal dari aplikasi ini.' }, 403);
  if (rateLimited(context?.ip ?? 'unknown')) return jsonResponse({ error: 'Batas pemindaian tercapai. Coba lagi satu menit lagi.' }, 429);
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return jsonResponse({ error: 'Gemini belum dikonfigurasi. Admin perlu mengatur GEMINI_API_KEY di Netlify.' }, 503);
  const contentLength = Number(request.headers.get('content-length'));
  if (Number.isFinite(contentLength) && contentLength > MAX_REQUEST_BYTES) return jsonResponse({ error: 'Ukuran bon maksimal 4 MB.' }, 413);

  let form;
  try { form = await request.formData(); }
  catch { return jsonResponse({ error: 'Format unggahan tidak valid.' }, 400); }
  const file = form.get('file');
  const text = form.get('text');
  const result = typeof text === 'string'
    ? await parseReceiptTextWithGemini(text, apiKey)
    : await parseReceiptWithGemini(file, apiKey);
  return jsonResponse(result.body, result.status);
};
