import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { resolve } from 'node:path';

const fakeKey = 'mock-gemini-secret';
const mockLoader = resolve('tests/mock-gemini-fetch.mjs');

async function startServer(mode, useKey = true, additionalEnv = {}) {
  const port = 20_000 + Math.floor(Math.random() * 20_000);
  const env = { ...process.env, PORT: String(port), ENABLE_ILOGBOOK_AUTOMATION: 'false', MOCK_GEMINI_MODE: mode };
  for (const name of ['GEMINI_API_KEY', 'GEMINI_RESEARCH_API_KEY', 'GEMINI_SIMILARITY_API_KEY', 'OCR_SPACE_API_KEY', 'WITHOUTBG_API_KEY', 'CLOUDCONVERT_API_KEY', 'THEME_ADMIN_KEY']) delete env[name];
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
  assert.ok(!`${logs.stdout}\n${logs.stderr}`.includes(fakeKey), 'server logs must not include the fake API key');
}

async function startResearchJob(baseUrl, forwardedIp) {
  const response = await fetch(`${baseUrl}/api/ai/research`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(forwardedIp ? { 'x-forwarded-for': forwardedIp } : {}) },
    body: JSON.stringify({ prompt: 'Summarize the synthetic source.', context: 'This is synthetic test content.' }),
  });
  return response;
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
  const response = await startResearchJob(missingKeyServer.baseUrl);
  assert.equal(response.status, 503);
  assert.match((await response.json()).error, /belum dikonfigurasi/i);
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
    assert.match(job.error, new RegExp(`HTTP ${expectedStatus}`));
    assert.ok(!job.error.includes(fakeKey), 'API error must redact the fake key');
  } finally {
    await stopServer(server);
  }
}

const fallbackServer = await startServer('fallback');
try {
  const response = await startResearchJob(fallbackServer.baseUrl);
  assert.equal(response.status, 202);
  const { jobId } = await response.json();
  const job = await pollJob(fallbackServer.baseUrl, jobId);
  assert.equal(job.status, 'done');
  assert.equal(job.text, 'mock success after request 2');
} finally {
  await stopServer(fallbackServer);
}

console.log('Mock API smoke passed: missing/invalid AI key, quota, model fallback, job polling, key redaction, and configured/unconfigured theme admin key.');
