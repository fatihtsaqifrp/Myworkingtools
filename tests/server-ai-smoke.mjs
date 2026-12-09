import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { resolve } from 'node:path';

const fakeKey = 'mock-gemini-secret';
const mockLoader = resolve('tests/mock-gemini-fetch.mjs');

async function startServer(mode, useKey = true, additionalEnv = {}) {
  const port = 20_000 + Math.floor(Math.random() * 20_000);
  const env = { ...process.env, PORT: String(port), ENABLE_ILOGBOOK_AUTOMATION: 'false', MOCK_GEMINI_MODE: mode };
  for (const name of ['GEMINI_API_KEY', 'GEMINI_RESEARCH_API_KEY', 'GEMINI_SIMILARITY_API_KEY', 'GEMINI_TOOLS_API_KEY', 'GEMINI_MEDIA_API_KEY', 'GEMINI_FALLBACK_API_KEY', 'GEMINI_MODEL', 'OCR_SPACE_API_KEY', 'WITHOUTBG_API_KEY', 'CLOUDCONVERT_API_KEY', 'THEME_ADMIN_KEY']) delete env[name];
  if (useKey) env.GEMINI_RESEARCH_API_KEY = fakeKey;
  Object.assign(env, additionalEnv);
  env.NODE_OPTIONS = `${env.NODE_OPTIONS ? `${env.NODE_OPTIONS} ` : ''}--import=${mockLoader}`;

  const child = spawn(process.execPath, ['server/index.mjs'], { env, stdio: ['ignore', 'pipe', 'pipe'] });
  let stdout = '';
  let stderr = '';
  child.stdout.setEncoding('utf8').on('data', (chunk) => { stdout += chunk; });
  child.stderr.setEncoding('utf8').on('data', (chunk) => { stderr += chunk; });
  const baseUrl = `http://127.0.0.1:${port}`;

  for (let attempt = 0; attempt < 100; attempt += 1) {
    if (child.exitCode !== null) throw new Error(`Mock API server exited: ${stderr}`);
    try {
      const response = await fetch(`${baseUrl}/api/health`);
      if (response.ok) return { child, baseUrl, getLogs: () => ({ stdout, stderr }) };
    } catch { /* server is still starting */ }
    await delay(100);
  }
  child.kill('SIGTERM');
  throw new Error('Mock API server did not become ready');
}

async function stopServer(server) {
  server.child.kill('SIGTERM');
  await Promise.race([
    new Promise((resolveExit) => server.child.once('exit', resolveExit)),
    delay(3000),
  ]);
  const logs = server.getLogs();
  for (const secret of [fakeKey, 'mock-fallback-secret', 'mock-receipt-secret', 'mock-research-secret', 'mock-similarity-secret', 'mock-tools-secret', 'mock-media-secret']) {
    assert.ok(!`${logs.stdout}\n${logs.stderr}`.includes(secret), 'server logs must not include API keys');
  }
}

async function startResearchJob(baseUrl, forwardedIp) {
  return startLaneJob(baseUrl, '/api/ai/research', { prompt: 'Summarize the synthetic source.', context: 'This is synthetic test content.' }, forwardedIp);
}

async function startLaneJob(baseUrl, path, body, forwardedIp) {
  return fetch(`${baseUrl}${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(forwardedIp ? { 'x-forwarded-for': forwardedIp } : {}) },
    body: JSON.stringify(body),
  });
}

async function parseReceipt(baseUrl) {
  const form = new FormData();
  form.set('text', 'Kopi 25000');
  return fetch(`${baseUrl}/api/split-bill/parse`, { method: 'POST', body: form });
}

async function pollJob(baseUrl, id) {
  for (let attempt = 0; attempt < 40; attempt += 1) {
    const response = await fetch(`${baseUrl}/api/ai/jobs/${id}`);
    assert.equal(response.status, 200);
    const job = await response.json();
    if (job.status !== 'processing') return job;
    await delay(25);
  }
  throw new Error('Mock AI job did not finish');
}

const missingKeyServer = await startServer('success', false);
try {
  const health = await (await fetch(`${missingKeyServer.baseUrl}/api/health`)).json();
  assert.equal(health.ai, 'degraded');
  assert.equal(health.lanes.research, 'not_configured');
  assert.equal(health.lanes.fallback, 'not_configured');
  assert.ok(!JSON.stringify(health).includes(fakeKey), 'health must not return API keys');
  const response = await startResearchJob(missingKeyServer.baseUrl);
  assert.equal(response.status, 202);
  const missingJob = await pollJob(missingKeyServer.baseUrl, (await response.json()).jobId);
  assert.equal(missingJob.status, 'failed');
  assert.equal(missingJob.errorStatus, 503);
  assert.match(missingJob.error, /belum aktif/i);
  const theme = await fetch(`${missingKeyServer.baseUrl}/api/theme`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ theme: 'default', password: 'fatih2026' }),
  });
  assert.equal(theme.status, 503, 'theme changes must be disabled when no admin key is configured');
  assert.equal((await theme.json()).error, 'theme_admin_not_configured');
} finally {
  await stopServer(missingKeyServer);
}

const noCrossLaneBorrowServer = await startServer('success', false, { GEMINI_API_KEY: fakeKey });
try {
  const response = await startResearchJob(noCrossLaneBorrowServer.baseUrl);
  const job = await pollJob(noCrossLaneBorrowServer.baseUrl, (await response.json()).jobId);
  assert.equal(job.status, 'failed', 'research must not borrow the receipt key');
  assert.equal(job.errorStatus, 503);
  assert.match(job.error, /GEMINI_RESEARCH_API_KEY/);
} finally {
  await stopServer(noCrossLaneBorrowServer);
}

const receiptLaneServer = await startServer('success', false, { GEMINI_API_KEY: fakeKey });
try {
  const response = await startLaneJob(receiptLaneServer.baseUrl, '/api/ai/relationship', { context: 'Synthetic relationship notes.' });
  const job = await pollJob(receiptLaneServer.baseUrl, (await response.json()).jobId);
  assert.equal(job.status, 'done', 'relationship analysis should use the receipt lane key');
  assert.equal(job.model, 'gemini-3.5-flash');
} finally {
  await stopServer(receiptLaneServer);
}

const menstrualServer = await startServer('success');
try {
  const path = '/api/ai/menstrual';
  const summary = { flow: 'Ringan', pain: 4, symptoms: ['Kram'] };
  assert.equal((await startLaneJob(menstrualServer.baseUrl, path, summary)).status, 400);
  assert.equal((await startLaneJob(menstrualServer.baseUrl, path, { ...summary, consent: true, flow: 'Deras' })).status, 400);
  assert.equal((await startLaneJob(menstrualServer.baseUrl, path, { ...summary, consent: true, symptoms: ['Teks bebas'] })).status, 400);
  const response = await startLaneJob(menstrualServer.baseUrl, path, { ...summary, consent: true });
  assert.equal(response.status, 202);
  const job = await pollJob(menstrualServer.baseUrl, (await response.json()).jobId);
  assert.equal(job.status, 'done');
  assert.equal(job.text, 'mock success after request 1');
} finally {
  await stopServer(menstrualServer);
}

const similarityLaneServer = await startServer('success', false, { GEMINI_SIMILARITY_API_KEY: fakeKey });
try {
  const response = await startLaneJob(similarityLaneServer.baseUrl, '/api/ai/similarity', { action: 'paraphrase', sentence: 'Kalimat sintetis untuk pengujian lane.' });
  const job = await pollJob(similarityLaneServer.baseUrl, (await response.json()).jobId);
  assert.equal(job.status, 'done', 'similarity should use its own lane key');
  assert.equal(job.model, 'gemini-3.8-flash');
} finally {
  await stopServer(similarityLaneServer);
}

const fullyConfiguredHealthServer = await startServer('success', false, {
  GEMINI_API_KEY: 'mock-receipt-secret',
  GEMINI_RESEARCH_API_KEY: 'mock-research-secret',
  GEMINI_SIMILARITY_API_KEY: 'mock-similarity-secret',
  GEMINI_TOOLS_API_KEY: 'mock-tools-secret',
  GEMINI_MEDIA_API_KEY: 'mock-media-secret',
  GEMINI_FALLBACK_API_KEY: 'mock-fallback-secret',
});
try {
  const health = await (await fetch(`${fullyConfiguredHealthServer.baseUrl}/api/health`)).json();
  assert.equal(health.ai, 'ok');
  assert.ok(Object.values(health.lanes).every((status) => status === 'active'));
  for (const secret of ['mock-receipt-secret', 'mock-research-secret', 'mock-similarity-secret', 'mock-tools-secret', 'mock-media-secret', 'mock-fallback-secret']) {
    assert.ok(!JSON.stringify(health).includes(secret), 'health must never expose configured key values');
  }
} finally {
  await stopServer(fullyConfiguredHealthServer);
}

const configuredThemeServer = await startServer('success', false, { THEME_ADMIN_KEY: 'mock-theme-admin-secret' });
try {
  const request = (password) => fetch(`${configuredThemeServer.baseUrl}/api/theme`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ theme: 'default', password }),
  });
  assert.equal((await request('wrong')).status, 401);
  const accepted = await request('mock-theme-admin-secret');
  assert.equal(accepted.status, 200);
  assert.equal((await accepted.json()).theme, 'default');
} finally {
  await stopServer(configuredThemeServer);
}

for (const [mode, expectedStatus] of [['invalid', 403], ['quota', 429]]) {
  const server = await startServer(mode);
  try {
    const response = await startResearchJob(server.baseUrl);
    assert.equal(response.status, 202);
    const { jobId } = await response.json();
    const job = await pollJob(server.baseUrl, jobId);
    assert.equal(job.status, 'failed');
    assert.equal(job.errorStatus, expectedStatus);
    if (expectedStatus === 429) assert.ok(job.retryAfter >= 1);
    else assert.match(job.error, new RegExp(`HTTP ${expectedStatus}`));
    assert.ok(!job.error.includes(fakeKey), 'API error must redact the fake key');
  } finally {
    await stopServer(server);
  }
}

const fallbackServer = await startServer('fallback', true, { GEMINI_FALLBACK_API_KEY: 'mock-fallback-secret' });
try {
  const response = await startResearchJob(fallbackServer.baseUrl);
  assert.equal(response.status, 202);
  const { jobId } = await response.json();
  const job = await pollJob(fallbackServer.baseUrl, jobId);
  assert.equal(job.status, 'done');
  assert.equal(job.text, 'mock success after request 2');
  const health = await (await fetch(`${fallbackServer.baseUrl}/api/health`)).json();
  assert.equal(health.lanes.research, 'cooldown');
  assert.equal(health.lanes.fallback, 'active');
} finally {
  await stopServer(fallbackServer);
}

const receiptFallbackServer = await startServer('receipt-fallback', false, {
  GEMINI_API_KEY: fakeKey,
  GEMINI_FALLBACK_API_KEY: 'mock-fallback-secret',
});
try {
  const response = await parseReceipt(receiptFallbackServer.baseUrl);
  assert.equal(response.status, 200);
  assert.equal((await response.json()).items[0].amount, 25000);
  const health = await (await fetch(`${receiptFallbackServer.baseUrl}/api/health`)).json();
  assert.equal(health.lanes.receipt, 'cooldown');
  assert.equal(health.lanes.fallback, 'active');
} finally {
  await stopServer(receiptFallbackServer);
}

const missingPrimaryFallbackServer = await startServer('success', false, { GEMINI_FALLBACK_API_KEY: 'mock-fallback-secret' });
try {
  const response = await startResearchJob(missingPrimaryFallbackServer.baseUrl);
  const job = await pollJob(missingPrimaryFallbackServer.baseUrl, (await response.json()).jobId);
  assert.equal(job.status, 'done', 'a configured fallback should serve a lane with no primary key');
} finally {
  await stopServer(missingPrimaryFallbackServer);
}

const modelOverrideServer = await startServer('success', true, {
  GEMINI_MODEL: 'gemini-global-test',
  GEMINI_MODEL_RESEARCH: 'gemini-research-test',
});
try {
  const response = await startResearchJob(modelOverrideServer.baseUrl);
  const job = await pollJob(modelOverrideServer.baseUrl, (await response.json()).jobId);
  assert.equal(job.status, 'done');
  assert.equal(job.model, 'gemini-research-test', 'lane-specific model should override the global model');
} finally {
  await stopServer(modelOverrideServer);
}

const quotaFallbackServer = await startServer('primary-quota', true, { GEMINI_FALLBACK_API_KEY: 'mock-fallback-secret' });
try {
  const response = await startResearchJob(quotaFallbackServer.baseUrl);
  const job = await pollJob(quotaFallbackServer.baseUrl, (await response.json()).jobId);
  assert.equal(job.status, 'done', '429 from the research key should fail over to fallback');
} finally {
  await stopServer(quotaFallbackServer);
}

const exhaustedFallbackServer = await startServer('quota', true, { GEMINI_FALLBACK_API_KEY: 'mock-fallback-secret' });
try {
  const response = await startResearchJob(exhaustedFallbackServer.baseUrl);
  const job = await pollJob(exhaustedFallbackServer.baseUrl, (await response.json()).jobId);
  assert.equal(job.status, 'failed');
  assert.equal(job.errorStatus, 429);
  assert.ok(job.retryAfter >= 60, 'both exhausted keys should include a retry delay');
  const health = await (await fetch(`${exhaustedFallbackServer.baseUrl}/api/health`)).json();
  assert.equal(health.lanes.research, 'cooldown');
  assert.equal(health.lanes.fallback, 'cooldown');
} finally {
  await stopServer(exhaustedFallbackServer);
}

console.log('Mock API smoke passed: six-lane health, missing lane and fallback, invalid key, quota cooldown, fallback recovery, job polling, and key redaction.');
