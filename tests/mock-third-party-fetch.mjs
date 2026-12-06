import { readFile } from 'node:fs/promises';

const fixturePng = await readFile(new URL('../test-fixtures/sample.png', import.meta.url));
const fixturePdf = await readFile(new URL('../test-fixtures/text.pdf', import.meta.url));
const json = (body, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { 'content-type': 'application/json' },
});

globalThis.fetch = async (input, init = {}) => {
  const url = new URL(typeof input === 'string' ? input : input instanceof URL ? input.href : input.url);
  if (url.hostname === 'generativelanguage.googleapis.com' && url.pathname.includes('/interactions')) {
    return json({ steps: [{ type: 'model_output', content: [{ text: 'Kalimat ini telah diubah dengan susunan kata yang berbeda.' }] }] });
  }
  if (url.hostname === 'generativelanguage.googleapis.com' && url.pathname.includes(':generateContent')) {
    const requestText = typeof init.body === 'string' ? init.body : input instanceof Request ? await input.clone().text() : '{}';
    const requestBody = JSON.parse(requestText);
    const hasReceiptSchema = Boolean(requestBody?.generationConfig?.responseSchema);
    const text = hasReceiptSchema
      ? JSON.stringify({ merchantName: 'Toko Sintetis', currency: 'IDR', items: [{ name: 'Coffee', quantity: '1', amount: 25000 }], subtotal: 25000, taxesIncludedInSubtotal: false, taxes: [], serviceCharge: 0, tip: 0, discount: 0, total: 25000, notes: 'Mock fixture only' })
      : 'Jawaban AI mock untuk data sintetis.';
    return json({ candidates: [{ content: { parts: [{ text }] } }] });
  }
  if (url.hostname === 'api.ocr.space' && url.pathname === '/parse/image') {
    return json({ IsErroredOnProcessing: false, ParsedResults: [{ ParsedText: 'MOCK OCR TEXT\nCoffee 25000\nBread 12000\nTotal 37000' }], ProcessingTimeInMilliseconds: 7 });
  }
  if (url.hostname === 'api.withoutbg.com' && url.pathname === '/available-credit') {
    return json({ credit: 42, expiration_date: '2099-01-01' });
  }
  if (url.hostname === 'api.withoutbg.com' && url.pathname === '/v1.0/image-without-background') {
    return new Response(fixturePng, { headers: { 'content-type': 'image/png' } });
  }
  if (url.hostname === 'api.cloudconvert.com' && url.pathname === '/v2/users/me') {
    return json({ data: { credits: 17 } });
  }
  if (url.hostname === 'api.cloudconvert.com' && url.pathname === '/v2/jobs') {
    return json({ data: { id: 'synthetic-job', tasks: [
      { id: 'synthetic-upload', name: 'import-file', operation: 'import/upload', status: 'waiting', result: { form: { url: 'https://upload.synthetic.test/put', parameters: { token: 'synthetic' } } } },
      { id: 'synthetic-convert', name: 'convert-file', operation: 'convert', status: 'waiting' },
      { id: 'synthetic-export', name: 'export-file', operation: 'export/url', status: 'waiting' },
    ] } });
  }
  if (url.hostname === 'upload.synthetic.test' && url.pathname === '/put') return json({ ok: true });
  if (url.hostname === 'sync.api.cloudconvert.com' && url.pathname === '/v2/jobs/synthetic-job') {
    return json({ data: { id: 'synthetic-job', tasks: [
      { name: 'import-file', operation: 'import/upload', status: 'finished' },
      { name: 'convert-file', operation: 'convert', status: 'finished' },
      { name: 'export-file', operation: 'export/url', status: 'finished', result: { files: [{ url: 'https://download.synthetic.test/result.pdf', filename: 'result.pdf' }] } },
    ] } });
  }
  if (url.hostname === 'download.synthetic.test' && url.pathname === '/result.pdf') {
    return new Response(fixturePdf, { headers: { 'content-type': 'application/pdf' } });
  }
  throw new Error(`Blocked unexpected external fetch in synthetic API test: ${url.origin}${url.pathname}`);
};
