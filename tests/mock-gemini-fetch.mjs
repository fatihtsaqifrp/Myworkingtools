let upstreamCalls = 0;

globalThis.fetch = async (input, init = {}) => {
  const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
  if (!url.startsWith('https://generativelanguage.googleapis.com/')) {
    throw new Error('Unexpected external fetch in API mock test');
  }

  upstreamCalls += 1;
  const mode = process.env.MOCK_GEMINI_MODE;
  const secret = init.headers?.['x-goog-api-key'] ?? init.headers?.get?.('x-goog-api-key') ?? '';
  const requestBody = JSON.parse(init.body ?? '{}');
  const reply = (status, body) => new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });

  if (mode === 'invalid') return reply(403, { error: { message: `API key ${secret} is invalid` } });
  if (mode === 'quota') return reply(429, { error: { message: `API key ${secret} exceeded quota` } });
  if (mode === 'fallback' && upstreamCalls === 1) return reply(503, { error: { message: 'Temporary model outage' } });
  if (mode === 'primary-quota' && upstreamCalls === 1) return reply(429, { error: { message: `API key ${secret} exceeded quota` } });
  if (mode === 'receipt-fallback' && upstreamCalls === 1) return reply(429, { error: { message: `API key ${secret} exceeded quota` } });
  if (requestBody.generationConfig?.responseSchema) return reply(200, {
    candidates: [{ content: { parts: [{ text: JSON.stringify({ merchantName: 'Mock', currency: 'IDR', items: [{ name: 'Kopi', quantity: '1', amount: 25000 }], subtotal: 25000, taxesIncludedInSubtotal: false, taxes: [], serviceCharge: 0, tip: 0, discount: 0, total: 25000, notes: '' }) }] } }],
  });
  if (url.endsWith('/interactions') && requestBody.tools?.length) return reply(200, { steps: [{ type: 'model_output', content: [] }] });
  if (url.endsWith('/interactions')) return reply(200, { output_text: 'Kalimat parafrase mock.' });
  return reply(200, {
    candidates: [{ content: { parts: [{ text: `mock success after request ${upstreamCalls}` }] } }],
  });
};
