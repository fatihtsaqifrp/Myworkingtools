const { login } = require('./config/selectors.json');
const origin = new URL(login.url).origin;

class LoginError extends Error {
  constructor(message, retry = false, upstreamStatus) {
    super(message);
    this.retry = retry;
    this.upstreamStatus = upstreamStatus;
  }
}

function assertLoginOrigin(page) {
  if (new URL(page.url()).origin !== origin) {
    throw new LoginError('Alamat login berubah. Buka iLogbook resmi untuk memeriksa akses.');
  }
}

async function fillAccount(page, { username, password }) {
  assertLoginOrigin(page);
  const email = page.locator(login.username).first();
  const secret = page.locator(login.password).first();
  try {
    await email.fill(username, { timeout: 5000 });
    await secret.fill(password, { timeout: 5000 });
  } catch {
    throw new LoginError('Formulir email dan kata sandi belum tersedia. Ambil ulang CAPTCHA.');
  }
}

async function readCaptcha(page, previous, timeout) {
  const handle = await page.waitForFunction(({ selector, previous }) => {
    const image = document.querySelector(selector);
    if (!image?.complete || !image.naturalWidth || !image.src || image.src === previous) return false;
    return image.src;
  }, { selector: login.captchaImg, previous }, { timeout, polling: 150 });
  const src = await handle.jsonValue();
  await handle.dispose();
  assertLoginOrigin(page);
  if (/^data:image\/(png|jpeg|webp);base64,/i.test(src)) return src.split(',')[1];
  return (await page.locator(login.captchaImg).first().screenshot({ timeout: 2500 })).toString('base64');
}

async function openCaptcha(page) {
  // Wait for the actual image, independent of placeholder text and unrelated page resources.
  for (let attempt = 0; attempt < 2; attempt++) {
    let stage = 'halaman login';
    let failed;
    const onResponse = response => {
      if (response.status() < 400) return;
      const type = response.request().resourceType();
      const path = new URL(response.url()).pathname;
      if (type === 'script' || /\/api\/(client_auth|captcha)$/.test(path)) {
        failed = { status: response.status(), resource: type === 'script' ? 'skrip login' : 'layanan CAPTCHA' };
      }
    };
    page.on('response', onResponse);
    try {
      const deadline = Date.now() + 11000;
      const response = await page.goto(login.url, { waitUntil: 'commit', timeout: 8500 });
      assertLoginOrigin(page);
      if (!response?.ok()) {
        const status = response?.status();
        throw new LoginError(`iLogbook tidak dapat membuka halaman login dari Render (HTTP ${status}).`, status >= 500, status);
      }
      stage = 'gambar CAPTCHA';
      return await readCaptcha(page, '', Math.max(500, deadline - Date.now()));
    } catch (cause) {
      if (cause instanceof LoginError && !cause.retry) throw cause;
      if (failed && [401, 403, 429].includes(failed.status)) {
        throw new LoginError(`iLogbook menolak akses Render ke ${failed.resource} (HTTP ${failed.status}).`, false, failed.status);
      }
      if (attempt === 0 && !page.isClosed()) continue;
      if (cause instanceof LoginError) throw cause;
      if (failed) throw new LoginError(`Gagal memuat ${failed.resource} iLogbook (HTTP ${failed.status}).`, false, failed.status);
      const code = cause.message.match(/net::ERR_[A-Z_]+/)?.[0];
      const hasForm = await page.locator(login.password).first().isVisible().catch(() => false);
      const detail = code || (hasForm ? stage : 'halaman atau formulir login');
      throw new LoginError(`Render belum bisa memuat iLogbook (${detail}) setelah dua percobaan. Coba lagi atau buka situs resmi.`);
    } finally {
      page.off('response', onResponse);
    }
  }
}

async function refreshCaptcha(page) {
  assertLoginOrigin(page);
  const before = await page.locator(login.captchaImg).first().evaluate(img => img.src, undefined, { timeout: 2000 });
  await page.locator(login.captchaRefresh).first().click({ timeout: 3000 });
  return readCaptcha(page, before, 9000);
}

module.exports = { openCaptcha, refreshCaptcha, fillAccount, LoginError, assertLoginOrigin };
