import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const browser = await chromium.launch({
  args: ['--no-sandbox'],
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined,
});
const page = await browser.newPage({ timezoneId: 'Asia/Jakarta' });
page.setDefaultTimeout(6500);
const click = (name) => page.getByRole('button', { name, exact: true }).click();
const visible = (text) => page.getByText(text, { exact: true }).waitFor();
const open = async () => {
  await page.locator('input[type="search"]').fill('Keuangan Pribadi');
  await page.getByRole('button').filter({ hasText: 'Keuangan Pribadi' }).first().click();
  await click('Utang & cicilan');
};
try {
  await page.goto(process.env.SMOKE_URL ?? 'http://127.0.0.1:10000/', { waitUntil: 'networkidle' });
  await page.evaluate(
    () =>
      new Promise((resolve, reject) => {
        const db = indexedDB.open('fatih-finance-ledger-v1', 1);
        db.onupgradeneeded = () => db.result.createObjectStore('app-state', { keyPath: 'id' });
        db.onsuccess = () => {
          const transaction = db.result.transaction('app-state', 'readwrite');
          const profile = { book: 'personal', profileId: 'p' };
          transaction.objectStore('app-state').put({
            id: 'main',
            value: {
              profiles: [{ id: 'p', name: 'Test', businessName: '' }],
              quotes: {},
              accounts: [
                { ...profile, id: 'bank', name: 'Bank', openingBalance: 2605703 },
                { ...profile, id: 'loan', name: 'Cicilan Laptop', openingBalance: 4647249, accountType: 'loan' },
              ],
              entries: [
                {
                  ...profile,
                  id: 'legacy',
                  accountId: 'bank',
                  account: 'Bank',
                  destinationAccountId: 'loan',
                  kind: 'debt_payment',
                  amount: 1549083,
                  principalAmount: 0,
                  category: 'Pokok cicilan',
                  description: 'Laptop',
                  date: new Date().toLocaleDateString('sv-SE'),
                },
              ],
            },
          });
          transaction.oncomplete = () => {
            db.result.close();
            resolve();
          };
          transaction.onerror = () => reject(transaction.error);
        };
      }),
  );
  await open();
  await visible('Rp 4.647.249 terutang');
  await click('Koreksi pokok');
  await click('Seluruh pembayaran adalah pokok');
  await click('Simpan koreksi');
  await visible('Rp 3.098.166 terutang');
  await visible('Kas: Rp 1.056.620');
  await page.getByText(/Menyimpan perubahan/).waitFor({ state: 'hidden' });
  await page.reload({ waitUntil: 'networkidle' });
  await open();
  await visible('Rp 3.098.166 terutang');
  await page.getByLabel(/^Jenis/).selectOption('debt_payment');
  await page
    .getByLabel('Tanggal', { exact: true })
    .fill(await page.evaluate(() => new Date().toLocaleDateString('sv-SE')));
  const total = page.getByLabel(/Total pembayaran/);
  const principal = page.getByLabel(/Bagian pokok/);
  for (const [name, amount, part, balance] of [
    ['A', 300000, 250000, 'Rp 2.848.166 terutang'],
    ['B', 200000, 200000, 'Rp 2.648.166 terutang'],
  ]) {
    await page.getByLabel('Keterangan').fill(name);
    await total.fill(String(amount));
    await page.waitForFunction(
      (value) => Array.from(document.querySelectorAll('input')).filter((i) => i.value === value).length === 2,
      String(amount),
    );
    assert.equal(await principal.inputValue(), String(amount));
    if (part !== amount) await principal.fill(String(part));
    await click('Simpan transaksi');
    await visible(balance);
  }
  await page.getByLabel(/^Kategori/).selectOption('Bunga / biaya');
  await page.getByLabel('Keterangan').fill('Biaya');
  await total.fill('10000');
  assert.equal(await principal.inputValue(), '0');
  await click('Simpan transaksi');
  await visible('Kas: Rp 546.620');
  await visible('Rp 2.648.166 terutang');
  console.log('Debt correction, persistence, split, principal-only and fee-only checks passed.');
} catch (error) {
  console.error((await page.locator('body').innerText()).slice(-1250));
  throw error;
} finally {
  await browser.close();
}
