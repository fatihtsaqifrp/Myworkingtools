import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const browser = await chromium.launch({
  args: ['--no-sandbox'],
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined,
});
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, timezoneId: 'Asia/Jakarta' });
page.setDefaultTimeout(7000);
const button = (name) => page.getByRole('button', { name, exact: true });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
async function open() {
  await page.goto(process.env.SMOKE_URL ?? 'http://127.0.0.1:10000/', { waitUntil: 'networkidle' });
  await page.locator('input[type="search"]').fill('Keuangan Pribadi');
  await page.getByRole('button').filter({ hasText: 'Keuangan Pribadi' }).first().click();
}
try {
  let payload;
  await page.route('**/api/ai/finance', (route) => {
    payload = route.request().postDataJSON();
    return route.fulfill({ json: { text: 'Saran pengujian' } });
  });
  await open();
  await button('Impor CSV').click();
  const date = await page.evaluate(() => new Date().toLocaleDateString('sv-SE'));
  const csv =
    'date,type,description,category,amount,account\n' +
    date +
    ',income,Secret salary,Gaji,5000000,Bank\n' +
    date +
    ',expense,Secret coffee,Makan,1000000,Bank\n';
  await page
    .getByLabel('Pilih file transaksi CSV')
    .setInputFiles({ name: 'test.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) });
  await button('Impor 2 baris valid').click();
  await button('Financial Planner').click();
  await button('+ Pernikahan').click();
  await page.getByLabel('Biaya dasar').fill('10000000');
  await page.getByLabel('Asumsi inflasi').fill('10');
  await button('Simpan tujuan').click();
  await page.getByText(/Sisihkan .* dari Bank/).waitFor();
  await button('Catat setoran').click();
  await page.getByLabel('Nominal setoran').fill('2000000');
  await page.getByLabel('Catatan', { exact: true }).fill('Secret note');
  await button('Simpan setoran').click();
  await page.getByText('16%', { exact: true }).waitFor();
  await button('Minta panduan AI').click();
  await page.getByText('Saran pengujian').waitFor();
  assert(!JSON.stringify(payload).includes('Secret'));
  const context = JSON.parse(payload.context);
  assert.equal(context.kasBebas, 2000000);
  assert.equal(context.tujuan[0].target, 12100000);
  await button('Tarik dana').click();
  await page.getByLabel('Nominal penarikan').fill('500000');
  await button('Simpan penarikan').click();
  await page.getByText('12%', { exact: true }).waitFor();
  await page.getByText('Menyimpan perubahan', { exact: false }).waitFor({ state: 'hidden' });
  await open();
  await button('Financial Planner').click();
  await page.getByText('12%', { exact: true }).waitFor();
  await page.getByText('Riwayat (2)').click();
  await page.getByText(/Secret note/).waitFor();
  await page.getByPlaceholder('Profil orang baru').fill('Profil dua');
  await button('Profil').click();
  await page.getByText(/Pilih contoh tujuan/).waitFor();
  assert.equal(await page.getByText(/Secret note/).count(), 0);
  const month = date.slice(0, 7);
  const profile = { profileId: 'sample', book: 'personal' };
  const goal = {
    id: 'goal',
    name: 'Liburan',
    cost: 7500000,
    base: month,
    deadline: month,
    inflation: 0,
    priority: 0,
    records: [],
  };
  const backup = {
    profiles: [{ id: 'sample', name: 'Sample', businessName: '', goals: [goal] }],
    quotes: {},
    accounts: [{ ...profile, id: 'bank', name: 'Bank', openingBalance: 3604497 }],
    entries: [
      {
        ...profile,
        id: 'buy',
        date,
        account: 'Bank',
        accountId: 'bank',
        kind: 'buy',
        assetType: 'mutual_fund',
        symbol: 'TEST',
        amount: 2547878,
        quantity: 1,
        unitPrice: 2547878,
        description: 'Test fund',
        category: 'Investasi',
      },
    ],
  };
  await page.getByText(/Menyimpan perubahan/).waitFor({ state: 'hidden' });
  page.once('dialog', (dialog) => dialog.accept());
  await page
    .locator('input[accept="application/json,.json"]')
    .setInputFiles({
      name: 'sample.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(backup)),
    });
  await page.getByText(/Tunda setoran baru.*2.547.878/).waitFor();
  await page.getByText(/Perlu Rp.7.500.000 lagi bulan ini/).waitFor();
  assert(!/Sisihkan Rp.0/.test(await page.locator('body').innerText()));
  await button('Catat setoran').click();
  await page.getByLabel(/Rekening atau investasi tempat/).selectOption('asset:mutual_fund-TEST');
  await page.getByLabel('Nominal setoran').fill('1000000');
  await button('Simpan setoran').click();
  await page.getByText('Rp 1.056.619', { exact: true }).waitFor();
  await page.getByText(/Perlu Rp.6.500.000 lagi bulan ini/).waitFor();
  await button('Catat setoran').click();
  await page.getByLabel(/Rekening atau investasi tempat/).selectOption('asset:mutual_fund-TEST');
  assert.equal(await page.getByLabel('Nominal setoran').getAttribute('max'), '1547878');
  assert.deepEqual(errors, []);
  console.log('Planner smoke passed');
} catch (error) {
  console.error(errors, (await page.locator('body').innerText()).slice(-1400));
  throw error;
} finally {
  await browser.close();
}
