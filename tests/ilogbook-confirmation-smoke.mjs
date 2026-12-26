import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import XLSX from 'xlsx';

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ serviceWorkers: 'block' });
  page.setDefaultTimeout(15000);
  const click = (text) => page.getByText(text, { exact: true }).first().click();
  await page.goto(process.env.BASE_URL || 'http://localhost:17845');
  await click('Kesehatan');
  await click('iLogbook · Catatan & Isian');
  await page.locator('#ilog-note').waitFor();
  const file = XLSX.utils.book_new();
  const rows = Array.from({ length: 4 }, (_, i) => ['2026-11-01', '0000' + (16 + i), 'Dyspepsia', 'Medik', 'Rujuk']);
  XLSX.utils.book_append_sheet(
    file,
    XLSX.utils.aoa_to_sheet([
      ['tanggal_pelayanan', 'no_rekam_medis', 'diagnosis', 'jenis_tindakan', 'status_rujukan'],
      ...Array(14).fill([]),
      ...rows,
    ]),
    'RS_UKP',
  );
  await page.locator('#ilogbook-excel-upload').setInputFiles({
    name: 'dummy.xlsx',
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    buffer: XLSX.write(file, { type: 'buffer', bookType: 'xlsx' }),
  });
  const start = page.getByRole('button', { name: 'Simpan otomatis · 4 draf' });
  await start.waitFor();
  await page.evaluate(() => {
    const discovery = new BroadcastChannel('fwt-ilogbook-links');
    const port = new BroadcastChannel('test-legacy');
    window.jobs = [];
    window.testChannels = [discovery, port];
    const timeout = (done, total, row) =>
      done +
      ' dari ' +
      total +
      ' draf terkonfirmasi. Berhenti di baris ' +
      row +
      '. Penyimpanan belum terkonfirmasi. Periksa draf di iLogbook sebelum mengulang agar tidak ganda.';
    const replies = [
      timeout(0, 4, 16),
      timeout(1, 3, 18),
      '1 draf terkonfirmasi. Periksa hasil di iLogbook. Tidak ada pengiriman final.',
      timeout(0, 4, 19),
      timeout(0, 4, 16),
    ];
    port.onmessage = ({ data }) => {
      if (data.type === 'start') window.jobs.push(data.packet.items.map((item) => item.number));
      if (data.type === 'start' && window.jobs.length === 5) return;
      const result = { type: 'done', job: data.job, message: replies.shift() };
      port.postMessage(result);
      port.postMessage(result);
    };
    discovery.postMessage({ id: port.name, busy: false });
  });
  await start.click();
  await page.getByText(/2 draf terkonfirmasi dari 4 baris/).waitFor();
  assert.deepEqual(await page.evaluate(() => window.jobs), [[16, 17, 18, 19], [17, 18, 19], [19]]);
  const dl = page.waitForEvent('download');
  await click('Unduh log iLogbook');
  const log = await readFile(await (await dl).path(), 'utf8');
  assert.match(log, /Baris 16 · Belum terkonfirmasi/);
  assert.match(log, /Baris 18 · Belum terkonfirmasi/);
  await start.click();
  await page.getByText(/Berhenti di baris 19/).waitFor();
  await start.click();
  await click('Hentikan antrean');
  await page.getByText(/Antrean dihentikan/).waitFor();
  assert.equal(await page.evaluate(() => window.jobs.length), 5);
  console.log('Legacy confirmation timeout, remaining rows, no repeats, log, mismatched receipt and stop passed');
} finally {
  await browser.close();
}
