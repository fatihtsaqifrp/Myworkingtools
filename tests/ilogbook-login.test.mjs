import assert from 'node:assert/strict';
import test from 'node:test';
import { EventEmitter } from 'node:events';
import login from '../Auto-ilogbook/ilogbook-auto/login.js';

function stubPage(statuses) {
  const page = new EventEmitter();
  page.url = () => 'https://internsip-logbook.kemkes.go.id/peserta/';
  page.isClosed = () => false;
  page.goto = async () => {
    const status = statuses.shift();
    return { status: () => status, ok: () => status === 200 };
  };
  page.waitForFunction = async () => ({
    jsonValue: async () => 'data:image/jpeg;base64,ZmFrZQ==',
    dispose: async () => {},
  });
  return page;
}

test('CAPTCHA loads independently of email and password fields after a transient outage', async () => {
  const page = stubPage([503, 200]);
  assert.equal(await login.openCaptcha(page), 'ZmFrZQ==');
  assert.equal(page.listenerCount('response'), 0);
});

test('access denial returns a clear HTTP error without repeating the request', async () => {
  const statuses = [403, 200];
  await assert.rejects(login.openCaptcha(stubPage(statuses)), /HTTP 403/);
  assert.deepEqual(statuses, [200]);
});

test('no account details are filled if the login page redirects off site', async () => {
  const page = stubPage([200]);
  page.url = () => 'https://example.invalid/';
  await assert.rejects(login.fillAccount(page, {}), /Alamat login berubah/);
});
