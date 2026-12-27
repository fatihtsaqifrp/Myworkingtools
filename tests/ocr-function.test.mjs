import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import ocrHandler from '../netlify/functions/ocr.mjs';

const originalEnv = new Map(['OCR_SPACE_API_KEY', 'UNLIMITED_OCR_URL', 'UNLIMITED_OCR_API_KEY'].map(key => [key, process.env[key]]));
const originalFetch = globalThis.fetch;

afterEach(() => {
  for (const [key, value] of originalEnv) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  globalThis.fetch = originalFetch;
});

function createRequest(formData, query = '') {
  return new Request('https://app.example/.netlify/functions/ocr' + query, {
    method: 'POST',
    headers: { origin: 'https://app.example', host: 'app.example' },
    body: formData,
  });
}

test('rejects requests from a different origin', async () => {
  const request = new Request('https://app.example/.netlify/functions/ocr', {
    method: 'POST',
    headers: { origin: 'https://untrusted.example', host: 'app.example' },
    body: new FormData(),
  });

  const response = await ocrHandler(request, { ip: 'origin-test' });
  assert.equal(response.status, 403);
});

test('requires a server-side OCR.space API key', async () => {
  delete process.env.OCR_SPACE_API_KEY;
  const response = await ocrHandler(createRequest(new FormData()), { ip: 'missing-key-test' });

  assert.equal(response.status, 503);
  assert.match((await response.json()).error, /OCR_SPACE_API_KEY/);
});

test('forwards image and OCR settings, then returns extracted text', async () => {
  process.env.OCR_SPACE_API_KEY = 'test-api-key';
  globalThis.fetch = async (url, options) => {
    assert.equal(url, 'https://api.ocr.space/parse/image');
    assert.equal(options.headers.apikey, 'test-api-key');
    assert.equal(options.body.get('language'), 'auto');
    assert.equal(options.body.get('OCREngine'), '3');
    assert.equal(options.body.get('isTable'), 'true');
    assert.equal(options.body.get('detectOrientation'), 'true');
    assert.equal(options.body.get('scale'), 'true');
    assert.equal(options.body.get('isOverlayRequired'), 'false');
    assert.equal(options.body.get('file').name, 'receipt.png');

    return Response.json({
      ParsedResults: [{ ParsedText: 'Invoice total: 120.00' }],
      ProcessingTimeInMilliseconds: '850',
    });
  };

  const formData = new FormData();
  formData.append('file', new File([new Uint8Array([1, 2, 3])], 'receipt.png', { type: 'image/png' }));
  const response = await ocrHandler(createRequest(formData), { ip: 'success-test' });

  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    text: 'Invoice total: 120.00',
    processingTimeMs: 850,
  });
});

test('rejects uploads larger than 1 MB', async () => {
  process.env.OCR_SPACE_API_KEY = 'test-api-key';
  const formData = new FormData();
  formData.append('file', new File([new Uint8Array(1024 * 1024 + 1)], 'large.png', { type: 'image/png' }));

  const response = await ocrHandler(createRequest(formData), { ip: 'size-limit-test' });
  assert.equal(response.status, 413);
});

test('limits requests to ten per minute per IP', async () => {
  process.env.OCR_SPACE_API_KEY = 'test-api-key';
  const ip = 'rate-limit-test';
  for (let index = 0; index < 10; index += 1) {
    const response = await ocrHandler(createRequest(new FormData()), { ip });
    assert.equal(response.status, 400);
  }

  const limitedResponse = await ocrHandler(createRequest(new FormData()), { ip });
  assert.equal(limitedResponse.status, 429);
});

function scanRequest(count, signature = [255, 216, 255]) {
  const form = new FormData();
  for (let i = 0; i < count; i++) {
    form.append('file', new Blob([new Uint8Array([...signature, i])]), 'page.jpg');
  }
  return createRequest(form, '?engine=unlimited');
}

test('Unlimited-OCR sends pages in order and returns clean Markdown without OCR.space', async () => {
  const url = 'https://model.example/v1/chat/completions';
  process.env.UNLIMITED_OCR_URL = url;
  process.env.UNLIMITED_OCR_API_KEY = 'secret';
  delete process.env.OCR_SPACE_API_KEY;
  for (const count of [1, 2]) {
    globalThis.fetch = async (target, options) => {
      assert.equal(target, url);
      assert.equal(options.headers.Authorization, 'Bearer secret');
      const body = JSON.parse(options.body);
      assert.equal(body.model, 'baidu/Unlimited-OCR');
      assert.equal(body.skip_special_tokens, false);
      assert.equal(body.vllm_xargs.window_size, count === 1 ? 128 : 1024);
      const parts = body.messages[0].content;
      assert.equal(parts.length, count + 1);
      assert.equal(parts[0].text, count === 1 ? '<image>document parsing.' : '<image><image>Multi page parsing.');
      for (let i = 0; i < count; i++) {
        assert.equal(parts[i+1].image_url.url, 'data:image/jpeg;base64,' + Buffer.from([255,216,255,i]).toString('base64'));
      }
      const content = '<PAGE><|ref|># Total<|/ref|><|det|>[[10,20]]<|/det|>' + (count === 2 ? '<PAGE>Rp 12.000' : '');
      return Response.json({ choices: [{ message: { content } }] });
    };
    const response = await ocrHandler(scanRequest(count), { ip: 'scan' });
    assert.equal(response.status, 200);
    assert.equal((await response.json()).text, count === 1 ? '# Total' : '# Total\n\nRp 12.000');
  }
});

test('Unlimited-OCR rejects invalid uploads and incomplete output without fallback', async () => {
  process.env.UNLIMITED_OCR_URL = 'https://model.example/v1/chat/completions';
  let calls = 0;
  globalThis.fetch = async () => {
    calls++;
    return Response.json({ choices: [{ finish_reason: 'length', message: { content: 'partial' } }] });
  };
  for (const [request, status] of [[scanRequest(9), 400], [scanRequest(1, [0]), 415], [scanRequest(1), 422]]) {
    assert.equal((await ocrHandler(request, { ip: 'bad-scan' })).status, status);
  }
  assert.equal(calls, 1);
});
