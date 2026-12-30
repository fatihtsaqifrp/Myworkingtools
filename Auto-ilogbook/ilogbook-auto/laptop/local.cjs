const express = require('express');
const { randomUUID } = require('node:crypto');
const { join } = require('node:path');
const { chromium } = require('playwright');
const { app, state } = require('./server.js');
const { login } = require('./config/selectors.json');

async function openBrowser() {
  for (const channel of ['chrome', 'msedge']) {
    try { return await chromium.launch({ channel, headless: false }); }
    catch { /* Try the other installed browser. */ }
  }
  throw new Error('Tidak bisa membuka Chrome atau Edge. Pastikan salah satunya sudah terpasang lalu jalankan lagi.');
}

async function launch(browser = null) {
  browser ??= await openBrowser();
  const local = express();
  const key = randomUUID();
  const allowed = new Set(['/api/checkpoint', '/api/upload', '/api/events', '/api/login/status', '/api/local/open', '/api/run', '/api/stop', '/api/logout']);
  const server = local.listen(0, '127.0.0.1');
  await new Promise((resolve, reject) => server.once('listening', resolve).once('error', reject));
  const host = '127.0.0.1:' + server.address().port;
  const origin = 'http://' + host;
  local.use((req, res, next) => {
    res.set({ 'Cache-Control': 'no-store', 'Content-Security-Policy': "default-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'", 'Referrer-Policy': 'no-referrer' });
    if (req.get('host') !== host || !req.headers.cookie?.split(/;\s*/).includes('ilogbook_local=' + key)
        || (req.method !== 'GET' && req.get('origin') !== origin)) return res.sendStatus(403);
    next();
  });
  local.use(express.static(join(__dirname, 'ui')));
  local.use((req, res, next) => allowed.has(req.path) ? next() : res.sendStatus(404));
  local.use(app);
  app.post('/api/local/open', async (_, res) => {
    const session = state();
    if (session.opening) return res.status(409).json({ ok: false, error: 'Browser sedang dibuka.' });
    session.opening = true;
    try {
      if (!session.page || session.page.isClosed()) {
        session.localPage = session.page = await browser.newPage({ locale: 'id-ID' });
      }
      await session.page.bringToFront();
      if (new URL(session.page.url()).origin !== new URL(login.url).origin) {
        const response = await session.page.goto(login.url, { waitUntil: 'domcontentloaded', timeout: 30000 });
        if (!response?.ok()) throw new Error('login unavailable');
      }
      res.json({ ok: true });
    } catch {
      await session.page?.close().catch(() => {});
      res.status(424).json({ ok: false, error: 'Situs iLogbook belum dapat dibuka. Periksa koneksi laptop dan coba lagi.' });
    } finally { session.opening = false; }
  });
  const stop = () => { server.close(); server.closeAllConnections(); };
  browser.once('disconnected', stop);
  try {
    const panel = await browser.newPage();
    await panel.context().addCookies([{ name: 'ilogbook_local', value: key, url: origin, httpOnly: true, sameSite: 'Strict' }]);
    await panel.goto(origin);
    panel.once('close', () => browser.close().catch(() => {}));
    console.log('iLogbook aktif di laptop. Tutup jendela panel setelah selesai.');
    return panel;
  } catch (error) {
    stop();
    await browser.close();
    throw error;
  }
}
module.exports = { launch };
