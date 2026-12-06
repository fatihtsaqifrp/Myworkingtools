import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright';

const baseUrl = process.env.SMOKE_URL ?? 'http://127.0.0.1:10000';
const browser = await chromium.launch({ headless: true, ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH } : {}), args: ['--no-sandbox'] });
try {
  const page = await browser.newPage();
  await page.goto(baseUrl, { waitUntil: 'domcontentloaded' });
  const checks = await page.evaluate(async () => {
    const file = new File([new Uint8Array([1, 2, 3])], 'synthetic.jpg', { type: 'image/jpeg' });
    const ocr = new FormData(); ocr.append('file', file); ocr.set('language', 'eng');
    const ocrResponse = await fetch('/api/ocr', { method: 'POST', body: ocr });
    const ocrBody = await ocrResponse.json();
    const bg = new FormData(); bg.append('file', file);
    const bgResponse = await fetch('/api/remove-background-cloud', { method: 'POST', body: bg });
    const bgBytes = new Uint8Array(await bgResponse.arrayBuffer());
    const creditResponse = await fetch('/api/withoutbg/credits');
    const creditBody = await creditResponse.json();
    const quotaResponse = await fetch('/api/cloudconvert/quota');
    const quotaBody = await quotaResponse.json();
    const conversion = new FormData(); conversion.append('file', new File([new Uint8Array([37, 80, 68, 70])], 'source.docx', { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' })); conversion.set('target', 'pdf');
    const convertResponse = await fetch('/api/convert-cloud', { method: 'POST', headers: { 'x-forwarded-for': '198.51.100.19' }, body: conversion });
    const convertBytes = new Uint8Array(await convertResponse.arrayBuffer());
    const splitBill = new FormData(); splitBill.set('text', 'Coffee 25000');
    const splitBillResponse = await fetch('/api/split-bill/parse', { method: 'POST', headers: { 'x-forwarded-for': '198.51.100.20' }, body: splitBill });
    const splitBillBody = await splitBillResponse.json();
    const makeJob = async (path, body) => {
      const testIp = path.endsWith('/relationship') ? '198.51.100.21' : path.endsWith('/finance') ? '198.51.100.22' : '198.51.100.23';
      const response = await fetch(path, { method: 'POST', headers: { 'content-type': 'application/json', 'x-forwarded-for': testIp }, body: JSON.stringify(body) });
      const accepted = await response.json();
      if (response.status !== 202) return { status: response.status, body: accepted };
      for (let attempt = 0; attempt < 40; attempt += 1) {
        const pollResponse = await fetch(`/api/ai/jobs/${accepted.jobId}`);
        const job = await pollResponse.json();
        if (job.status !== 'processing') return { status: pollResponse.status, body: job };
        await new Promise((resolve) => setTimeout(resolve, 25));
      }
      throw new Error(`Timed out waiting for ${path}`);
    };
    const relationship = await makeJob('/api/ai/relationship', { context: 'Catatan relasi sintetis: komunikasi berjalan baik.' });
    const finance = await makeJob('/api/ai/finance', { prompt: 'Ringkas data sintetis.', context: '{"income":100}' });
    const similarity = await makeJob('/api/ai/similarity', { action: 'paraphrase', sentence: 'Kalimat uji sintetis untuk parafrase.' });
    return {
      ocr: { status: ocrResponse.status, body: ocrBody },
      bg: { status: bgResponse.status, type: bgResponse.headers.get('content-type'), signature: [...bgBytes.slice(0, 8)] },
      credit: { status: creditResponse.status, body: creditBody },
      quota: { status: quotaResponse.status, body: quotaBody },
      convert: { status: convertResponse.status, type: convertResponse.headers.get('content-type'), signature: [...convertBytes.slice(0, 4)] },
      splitBill: { status: splitBillResponse.status, body: splitBillBody }, relationship, finance, similarity,
    };
  });
  assert.equal(checks.ocr.status, 200); assert.match(checks.ocr.body.text, /MOCK OCR TEXT/);
  assert.equal(checks.bg.status, 200); assert.equal(checks.bg.type, 'image/png'); assert.deepEqual(checks.bg.signature, [137, 80, 78, 71, 13, 10, 26, 10]);
  assert.equal(checks.credit.status, 200); assert.equal(checks.credit.body.credit, 42);
  assert.equal(checks.quota.status, 200); assert.equal(checks.quota.body.credits, 17);
  assert.equal(checks.convert.status, 200); assert.equal(checks.convert.type, 'application/pdf'); assert.deepEqual(checks.convert.signature, [37, 80, 68, 70]);
  assert.equal(checks.splitBill.status, 200); assert.equal(checks.splitBill.body.items[0].amount, 25000);
  for (const [name, lane] of Object.entries({ relationship: checks.relationship, finance: checks.finance, similarity: checks.similarity })) assert.equal(lane.body.status, 'done', `${name}: ${JSON.stringify(lane.body)}`);
  assert.match(checks.similarity.body.text, /susunan kata/);
  console.log('Production synthetic key-service smoke passed: OCR, withoutBG, CloudConvert, Split Bill, relationship, finance, and similarity lanes. Outbound fetches are mocked; unlisted hosts fail closed.');
} finally { await browser.close(); }
