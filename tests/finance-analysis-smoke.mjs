import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH });
try {
  const page = await browser.newPage({ timezoneId:'Asia/Jakarta', viewport:{ width:1440, height:920 }, reducedMotion:'reduce' });
  page.setDefaultTimeout(9000);
  const errors = [];
  page.on('pageerror', err => errors.push(err.message));
  await page.clock.setFixedTime(new Date('2026-12-29T08:00:00Z'));
  const button = name => page.getByRole('button', { name, exact:true });
  const open = async () => {
    await page.goto(process.env.SMOKE_URL ?? 'http://127.0.0.1:10000/');
    await page.fill('#directory-query','Keuangan Pribadi');
    await page.locator('#open-finance-personal').click();
    await button('Analisis').waitFor();
  };
  await open();
  await button('Impor CSV').click();
  const rows = Array.from({length:29}, (_,i) => {
    const date = new Date(Date.UTC(2026,11,29-i)).toISOString().slice(0,10);
    return date + ',expense,Test ' + i + ',' + ['Makan','Belanja','Transportasi'][i%3] + ',' + (25000+i%6*20000) + ',Bank';
  });
  rows.push('2026-12-21,income,Test salary,Gaji,900000,Bank','2026-11-30,income,Test bonus,Gaji,480000,Bank');
  const csv = ['date,type,description,category,amount,account', ...rows].join('\n');
  await page.getByLabel('Pilih file transaksi CSV').setInputFiles({ name:'demo.csv',mimeType:'text/csv',buffer:Buffer.from(csv) });
  await button('Impor 31 baris valid').click();
  await button('Analisis').click();
  await button('Simpan proyeksi').waitFor();
  const days = page.locator('.flow-days').first().locator('button');
  assert.equal(await days.count(),31);
  await days.nth(20).focus();
  assert.match(await page.locator('.flows figcaption').first().innerText(), /900.000/);
  const forecast = page.locator('.forecast-panel');
  assert.match(await forecast.innerText(),/1 Des – 28 Des/);
  if (process.env.PREVIEW) await page.locator('.ledger-analysis').screenshot({path:'test-artifacts/analysis.png'});
  await page.locator('.finance-workspace select').nth(1).selectOption('all');
  assert.equal(await days.count(),2);
  await page.locator('.finance-workspace select').nth(1).selectOption('custom');
  await page.getByLabel('Sampai', {exact:false}).first().fill('2026-12-22');
  await button('Simpan proyeksi').click();
  await forecast.getByText(/Proyeksi tersimpan/).waitFor();
  assert.match(await forecast.innerText(),/Aktual/);
  await page.waitForFunction(async () => {
    const db = await new Promise(resolve => { const req = indexedDB.open('fatih-finance-ledger-v1'); req.onsuccess = () => resolve(req.result); });
    const read = db.transaction('app-state').objectStore('app-state').get('main');
    const value = await new Promise(resolve => { read.onsuccess = () => resolve(read.result?.value); });
    db.close();
    return value?.profiles[0]?.forecasts?.length === 1 && value.entries.length === 31;
  });
  await open();
  await button('Analisis').click();
  await page.getByLabel('Riwayat proyeksi').selectOption({index:1});
  await forecast.getByText(/Proyeksi tersimpan/).waitFor();
  assert.match(await forecast.innerText(),/22 Des 2026/);
  await page.locator('.theme-toggle').click();
  for (const width of [390,320]) {
    await page.setViewportSize({ width,height:800 });
    assert.ok(await page.evaluate(()=>document.body.scrollWidth <= innerWidth), 'overflow at '+width);
    if (process.env.PREVIEW && width === 390) await forecast.screenshot({path:'test-artifacts/forecast-mobile.png'});
  }
  await button('Bulanan').click();
  assert.match(await forecast.innerText(),/Data belum cukup/);
  assert.deepEqual(errors, []);
  console.log('Analysis, history, projections, saved vs actual, mobile passed');
} finally { await browser.close(); }
