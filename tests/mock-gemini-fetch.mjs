let upstreamCalls = 0;

globalThis.fetch = async (input, init = {}) => {
  const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
  if (!url.startsWith('https://generativelanguage.googleapis.com/')) {
    throw new Error('Unexpected external fetch in API mock test');
  }

  upstreamCalls += 1;
  const mode = process.env.MOCK_GEMINI_MODE;
  const secret = init.headers?.['x-goog-api-key'] ?? init.headers?.get?.('x-goog-api-key') ?? '';
  const reply = (status, body) => new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });

  if (mode === 'invalid') return reply(403, { error: { message: `API key ${secret} is invalid` } });
  if (mode === 'quota') return reply(429, { error: { message: `API key ${secret} exceeded quota` } });
  if (mode === 'fallback' && upstreamCalls === 1) return reply(503, { error: { message: 'Temporary model outage' } });
  return reply(200, {
    candidates: [{ content: { parts: [{ text: `mock success after request ${upstreamCalls}` }] } }],
  });
};
