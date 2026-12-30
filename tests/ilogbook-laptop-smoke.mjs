// Run after npm run build. No real account or connection to Kemenkes is used.
import { chromium } from 'playwright';
import { createRequire } from 'node:module';
import { readFile, mkdtemp, mkdir, writeFile, rm, symlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve, dirname } from 'node:path';
import assert from 'node:assert/strict';
import JSZip from 'jszip';
import XLSX from 'xlsx';

const root = await mkdtemp(join(tmpdir(), 'ilogbook-test-'));
const dir = join(root, 'iLogbook-Laptop');
const browser = await chromium.launch();
try {
  const archive = await JSZip.loadAsync(await readFile('dist/downloads/iLogbook-Laptop.zip'));
  for (const file of Object.values(archive.files)) {
    if (file.dir) continue;
    assert(!/node_modules|output\/|\.xlsx$/.test(file.name));
    const dest = join(root, file.name);
    await mkdir(dirname(dest), { recursive: true });
    await writeFile(dest, await file.async('nodebuffer'));
  }
  await symlink(resolve('Auto-ilogbook/ilogbook-auto/node_modules'), join(dir, 'node_modules'), 'junction');
  const { launch } = createRequire(import.meta.url)(join(dir, 'local.cjs'));
  const panel = await launch(browser);
  panel.setDefaultTimeout(20000);
  assert.equal((await fetch(panel.url() + 'api/login/status')).status, 403);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet([{
    tanggal_pelayanan: '2026-03-25', kategori: 'Promkes', tipe_kegiatan: 'Advokasi', judul: 'Contoh simulasi',
  }]), 'PKM_UKM');
  await panel.locator('#file').setInputFiles({
    name: 'test.xlsx', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    buffer: XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' }),
  });
  await panel.waitForSelector('#sheet:enabled');
  assert.equal(await panel.locator('#sheet').inputValue(), 'PKM_UKM');
  assert(await panel.locator('#run').isDisabled());
  await panel.reload();
  await panel.waitForSelector('#sheet:enabled');
  assert.equal(await panel.locator('#sheet').inputValue(), 'PKM_UKM');
  assert.equal(await panel.locator('#mode').inputValue(), 'draft');
  const page = await browser.newPage();
  await page.route('**/*', route => route.fulfill({ contentType: 'text/html', body:
    '<button>Keluar</button><input type="date"><input placeholder="judul"><button>Pilih kategori</button>' +
    '<button>Pilih tipe kegiatan</button><li>Promkes</li><li>Advokasi</li>' +
    '<button onclick="document.querySelector(\'output\').textContent=\'Berhasil\'">Simpan Sebagai Draf</button>' +
    '<output role="status"></output>' }));
  browser.newPage = async () => page;
  await panel.click('#login');
  await panel.waitForSelector('#run:enabled');
  panel.on('dialog', dialog => dialog.accept());
  await panel.click('#run');
  await panel.getByText(/DRAF TERSIMPAN/).first().waitFor();
  assert.equal(await page.locator('input[type=date]').inputValue(), '2026-03-25');
  assert.equal(await page.locator('input[placeholder=judul]').inputValue(), 'Contoh simulasi');
  console.log('Laptop package, access checks and simulated draft passed.');
} finally {
  await browser.close();
  await rm(root, { recursive: true, force: true });
}
