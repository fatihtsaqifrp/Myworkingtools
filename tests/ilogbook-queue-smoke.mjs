import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import XLSX from 'xlsx';
const browser = await chromium.launch();
try {
  const web = await (await browser.newContext({ permissions: ['clipboard-read', 'clipboard-write'] })).newPage();
  const file = XLSX.utils.book_new();
  const row = {
    tanggal_pelayanan: '01/11/2026',
    jenis_tindakan: 'Medik',
    no_rekam_medis: '000011',
    diagnosis: 'Dyspepsia',
    diagnosis_banding: 'Acute appendicitis',
    status_rujukan: 'Rujuk',
  };
  XLSX.utils.book_append_sheet(
    file,
    XLSX.utils.json_to_sheet([row, { ...row, no_rekam_medis: '000022', status_rujukan: '' }, row]),
    'RS_UKP',
  );
  XLSX.utils.book_append_sheet(file, XLSX.utils.json_to_sheet([{ ...row, no_rekam_medis: '000033' }]), 'PKM_UKP');
  for (const name of ['RS_TM', 'PKM_TM']) {
    const tm = {
      tanggal_pelayanan: '2026-11-01',
      no_rekam_medis: name,
      diagnosis: 'Dyspepsia',
      tindakan_medis: 'Simulasi',
      nama_dpjp: 'Dokter Uji',
      inisial_pasien: 'ASD',
    };
    XLSX.utils.book_append_sheet(file, XLSX.utils.json_to_sheet([tm]), name);
  }
  XLSX.utils.book_append_sheet(
    file,
    XLSX.utils.json_to_sheet([
      { tanggal_pelayanan: '2026-11-01', kategori: 'Tes', tipe_kegiatan: 'Demo', judul: 'Kegiatan uji' },
    ]),
    'PKM_UKM',
  );
  await web.goto(process.env.BASE_URL || 'http://localhost:17845');
  const click = (t) => web.getByText(t, { exact: true }).first().click();
  await click('Kesehatan');
  await click('iLogbook · Catatan & Isian');
  await web.locator('#ilog-note').waitFor();
  await web
    .locator('main input[type=file]')
    .last()
    .setInputFiles({
      name: 'queue.xlsx',
      mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      buffer: XLSX.write(file, { type: 'buffer', bookType: 'xlsx' }),
    });
  await web.getByRole('button', { name: /RS_UKP/, pressed: true }).waitFor();
  assert(await web.getByText('Simpan otomatis · 3 draf').isDisabled());
  await click('Alternatif · Salin antrean manual');
  const bookmark = await web.getByRole('link', { name: 'Isi iLogbook', exact: true }).getAttribute('href');
  await click('Salin antrean · 3 baris');
  const referral = web.getByLabel('Status rujukan baris 3');
  await referral.waitFor();
  assert.equal(await referral.inputValue(), '');
  await referral.selectOption({ label: 'Tidak rujuk' });
  await click('Salin antrean · 3 baris');
  await web.getByText(/Baris 4 dilewati · duplikat baris 2/).waitFor();
  await web.getByLabel('Sampai baris').selectOption('3');
  await click('Salin antrean · 2 baris');
  await web.getByText(/2 baris disalin/).waitFor();
  const packet = await web.evaluate(() => navigator.clipboard.readText());
  assert.deepEqual(
    JSON.parse(packet).items.map((i) => i.row.status_rujukan),
    ['Rujuk', 'Tidak rujuk'],
  );

  // Intercept all navigation before opening the mock official form, including popups.
  const fake = await browser.newContext({ serviceWorkers: 'block' });
  const saves = [];
  await fake.exposeFunction('record', (s) => saves.push(s));
  let scenario = 'success';
  const dropdown = (key, title) => `
    <div><label>${title}</label>
      <div class="options-multi-${key}">
        <div class="flex flex-wrap relative" onclick="if(event.target===this)this.nextElementSibling.hidden=false"><div class="mb-2">Pilih diagnosis</div><div class="bg-arrow-down"></div></div>
        <div class="absolute" hidden><div><input placeholder="search" onkeyup="if(event.key==='Enter')setTimeout(()=>this.nextElementSibling.hidden=false,450)">
        <div class="overflow-y-auto" hidden><div class="cursor-pointer" onclick="record('WRONG')">Dyspepsia other</div>
        ${
          scenario === 'similar' && key === 'diagnosis_banding'
            ? ''
            : `<div class="cursor-pointer" onclick="
        const panel=this.parentElement.parentElement.parentElement;
        ${scenario === 'ignored' && key === 'diagnosis' ? '' : 'panel.previousElementSibling.textContent=this.textContent;'}
        panel.hidden=true">${key === 'diagnosis' ? 'Dyspepsia' : 'Acute appendicitis'}</div>`
        }
        </div></div></div>
      </div>
    </div>`;
  const simulate = (r) =>
    r.fulfill({
      contentType: 'text/html',
      body: `<!doctype html><html><body>
    <script>document.addEventListener('keydown', e => { if(e.key==='Enter')record('FINAL') })</script>
    <h2>Tambah data</h2>
    <div hidden>Data UKP berhasil tersimpan</div>
    ${scenario === 'timeout' ? '<div>Data TM berhasil tersimpan</div><span>Draf</span>' : ''}
    ${r.request().url().includes('ukmAdd') ? '<input placeholder="Masukkan judul"><select name="kategori"><option value=""></option><option>Tes</option></select><select name="tipe_kegiatan"><option value=""></option><option>Demo</option></select>' : ''}
    <input placeholder="Masukkan no. Rekam Medis">
    ${r.request().url().includes('medicalTreatmentAdd') ? '<input placeholder="Masukkan nama DPJP"><input placeholder="Contoh: Agus Salim Drian, ditulis ASD"><select name="tindakan_medis"><option value=""></option><option>Simulasi</option></select>' : ''}
    <h4>Tanggal pelayanan</h4>
    <div><button id="date" type="button" onclick="document.querySelector('section').hidden=false"><span class="bg-calendar" aria-hidden="true"></span><span>22/12/2026</span></button><button type="button" data-headlessui-focus-guard="true" aria-hidden="true"></button></div>
    <section hidden><div class="vc-title">Desember 2026</div>
    <button type="button" class="vc-arrow vc-prev" onclick="document.querySelector('.vc-title').textContent='November 2026'">Prev</button>
      <div class="vc-day id-2026-11-01"><button type="button" class="vc-day-content"
      onclick="document.body.onmousedown=()=>{document.querySelector('#date span:last-child').textContent='${scenario === 'wrongDate' ? '02/11/2026' : '01/11/2026'}'; document.querySelector('section').hidden=true;document.body.onmousedown=null}">1</button></div>
    </section>
    <select name="jenis_tindakan"><option value="">Pilih</option><option>Medik</option></select>
    ${scenario === 'missing' ? '' : dropdown('diagnosis', 'Diagnosis / masalah')}
    ${dropdown('diagnosis_banding', 'Diagnosis Banding')}
    ${
      r.request().url().includes('ukpAdd')
        ? `<label><input type="radio" hidden name="rujukan" value="true">Rujuk</label>
    <label><input type="radio" hidden checked name="rujukan" value="false">Tidak rujuk</label>`
        : ''
    }
    <form id="entry" onsubmit="event.preventDefault();record('FINAL');document.querySelector('#addFinal').showModal()">
    <button type="submit">Kirim Data</button></form>
    <dialog id="addFinal"><h2>Tambah data UKP</h2>Apakah Anda yakin ingin menambah data UKP baru ke logbook ?${scenario === 'addFinal' ? ' Kirim final' : ''}
      <button onclick="record('CANCEL');this.parentNode.close()">Batal</button>
      <button onclick="record(document.querySelector('[placeholder]').value);setTimeout(()=>{this.parentNode.close();if(document.querySelector('[placeholder]').value==='000022'){location.href='/peserta/ukpRs';return}history.pushState({},'', '/peserta/ukpPkm');document.body.innerHTML='<div><span>Data UKP berhasil tersimpan</span><button>×</button></div><table><tr><td>Draf</td></tr></table>'},400)">Tambah</button>
    </dialog>
    <button form="entry" onclick="if(location.pathname.endsWith('ukpAdd') && document.querySelector('[name=rujukan]:checked')?.value !== (document.querySelector('[placeholder]').value==='000022'?'false':'true'))record('WRONG REFERRAL');document.querySelector('${['addFinal','addDraft'].includes(scenario) ? '#addFinal' : '#draft'}').showModal()">Simpan Sebagai Draf</button>
    <dialog id="draft" role="dialog">Apakah Anda yakin menyimpan draf?
      <button type="button" onclick="record(Array.from(document.querySelectorAll('input[placeholder]:not([placeholder=search]),select[name=tindakan_medis],select[name=kategori],select[name=tipe_kegiatan]')).map(el=>el.value).filter(Boolean).join('|'));this.parentNode.close();document.querySelector('output').textContent=(document.querySelector('[placeholder]').value==='000011' ? '${scenario === 'timeout' ? '' : scenario === 'error' ? 'Gagal menyimpan' : 'Draf berhasil disimpan'}' : 'Draf berhasil disimpan')">Ya</button>
    </dialog>
    <output role="status"></output>
    </body></html>`,
    });
  await fake.route('**/*', simulate);
  const page = await fake.newPage();
  page.setDefaultTimeout(30000);
  page.on('pageerror', (e) => console.error(e.message));
  const url = 'https://internsip-logbook.kemkes.go.id/peserta/ukpAdd?typeStase=RS';
  async function open() {
    await page.goto(url);
    page.once('dialog', (dialog) => dialog.accept(packet));
    await page.evaluate((href) => {
      location.href = href;
    }, bookmark);
    await page.getByText('Mulai simpan 2 draf').waitFor();
  }
  async function run(mode, expect) {
    scenario = mode;
    await open();
    const popup = page.waitForEvent('popup');
    await page.getByText('Mulai simpan 2 draf').click();
    const worker = await popup;
    try {
      await page.getByText(/draf terkonfirmasi dari 2 baris/).waitFor({timeout: 45000});
      await page.getByText(expect).waitFor();
    } catch (err) {
      console.error(await page.locator('dialog:visible').textContent());
      throw err;
    } finally {
      await worker.close();
    }
    await page.getByText('Tutup', { exact: true }).click();
  }
  await open();
  await page.getByRole('button', { name: 'Batal', exact: true }).click();
  assert.deepEqual(saves, []);
  await run('addFinal', /Otomasi tidak menekan Tambah/);
  assert.deepEqual(saves.splice(0), ['CANCEL', 'CANCEL']);
  await run('success', /2 draf terkonfirmasi/);
  assert.deepEqual(saves, ['000011', '000022']);
  saves.length = 0;
  await run('wrongDate', /Baris 3 · Dilewati .*tanggal_pelayanan/);
  assert.deepEqual(saves, []);
  await run('missing', /Baris 2 · Draf tersimpan, periksa diagnosis/);
  assert.deepEqual(saves.splice(0), ['000011', '000022']);
  await run('ignored', /diagnosis .*pilihan belum terkonfirmasi/);
  assert.deepEqual(saves.splice(0), ['000011', '000022']);
  await run('similar', /diagnosis_banding .*hasil persis tidak ditemukan/);
  assert.deepEqual(saves.splice(0), ['000011', '000022']);
  console.log('Partial drafts continue after unavailable fields without approximate matches');
  await run('timeout', /1 draf terkonfirmasi dari 2 baris.*Baris 2 · Belum terkonfirmasi/s);
  assert.deepEqual(saves.splice(0), ['000011', '000022']);
  console.log('No confirmation on first row, next draft saved exactly once');
  await run('error', /1 draf terkonfirmasi dari 2 baris.*Baris 2 .*Penyimpanan belum terkonfirmasi/s);
  assert.deepEqual(saves, ['000011', '000022']);
  // A separate origin with the same framing policy as the official portal.
  const ctx = web.context();
  await ctx.exposeFunction('record', (s) => saves.push(s));
  const navigation = [];
  await ctx.exposeFunction('trackMenu', (code) => navigation.push(code));
  const dashboard = 'https://internsip-logbook.kemkes.go.id/peserta/home';
  await ctx.route('https://internsip-logbook.kemkes.go.id/**', (r) =>
    [dashboard, dashboard.replace('/home', '/loading')].includes(r.request().url())
      ? r.fulfill({
          contentType: 'text/html',
          headers: { 'Content-Security-Policy': "frame-src 'self'" },
          body: `<main>Dashboard</main><aside>
            <div><button onclick="trackMenu('RS');this.nextElementSibling.hidden=false">Logbook Rumah Sakit</button>
            <div hidden><button onclick="trackMenu('UKP');document.querySelector('main').hidden=false;document.querySelector('#add').hidden=false">UKP</button>
            <button onclick="document.querySelector('#rt').hidden=false">Tindakan medis</button></div></div>
            <div><button>Logbook Puskesmas</button><button onclick="trackMenu('PKM-UKP');document.querySelector('#pkm').hidden=false">UKP</button>
            <button onclick="document.querySelector('#pt').hidden=false">Tindakan medis</button>
            <button onclick="document.querySelector('#ukm').hidden=false">UKM</button></div></aside>
            <button hidden id="rt" onclick="trackMenu('RS_TM');location.href='/peserta/medicalTreatmentAdd?typeStase=RS'">Tambah data TM</button>
            <button hidden id="pt" onclick="trackMenu('PKM_TM');location.href='/peserta/medicalTreatmentAdd?typeStase=PKM'">Tambah data TM</button>
            <button hidden id="ukm" onclick="trackMenu('PKM_UKM');location.href='/peserta/ukmAdd?typeStase=PKM'">Tambah data UKM</button>
            <button hidden id="pkm" onclick="trackMenu('AddPKM');location.href='/peserta/ukpAdd?typeStase=PKM'">Tambah data UKP</button>
            <button hidden id="add" onclick="trackMenu('Add');location.href='/peserta/ukpAdd?typeStase=RS'">Tambah data UKP</button>`,
        })
      : r.request().url().endsWith('/peserta/ukpRs')
        ? r.fulfill({contentType:'text/html',body:'<h1>UKP</h1><div>Data UKP berhasil tersimpan</div><table><tr><td>Draf</td></tr></table>'})
      : scenario === 'expired'
        ? r.fulfill({ contentType: 'text/html', body: '<input type=password>' })
        : simulate(r),
  );
  const home = await ctx.newPage();
  home.on('pageerror', (e) => console.error(e.message));
  const standalone = await ctx.newPage();
  await standalone.goto(new URL('/ilogbook-link', web.url()).href);
  await standalone.getByText(/Tab ini tidak terhubung/).waitFor({ timeout: 5000 });
  await standalone.close();
  async function checkWarning(pattern) {
    const warning = home.waitForEvent('dialog', { timeout: 4000 });
    const run = home.evaluate((href) => {
      location.href = href;
    }, bookmark);
    const dialog = await warning;
    const message = dialog.message();
    await dialog.dismiss();
    await run;
    assert.match(message, pattern);
    assert.equal(await home.locator('html[data-fwt-filling]').count(), 0);
  }
  await home.goto(dashboard.replace('/home', '/loading'));
  await checkWarning(/Tunggu sampai Beranda/);
  await home.goto(dashboard);
  await home.evaluate(() => {
    window.open = () => null;
  });
  await checkWarning(/Tab koneksi diblokir/);
  await home.reload();
  console.log('Loading page, blocked tabs and missing opener handled');
  const popup = home.waitForEvent('popup', { timeout: 5000 });
  await home.evaluate((href) => {
    location.href = href;
  }, bookmark);
  const connection = await popup;
  connection.on('pageerror', (e) => console.error(e.message));
  await connection.getByText(/Terhubung/).waitFor({ timeout: 5000 });
  web.setDefaultTimeout(30000);
  const initial = saves.length;
  scenario = 'addDraft';
  await click('Simpan otomatis · 2 draf');
  await web.getByText(/2 draf terkonfirmasi/).waitFor();
  assert.deepEqual(saves.slice(initial), ['000011', '000022']);
  console.log('UKP save toast recognized on navigation and full reload');
  const logDownload = web.waitForEvent('download');
  await click('Unduh log iLogbook');
  const report = await (await import('node:fs/promises')).readFile(await (await logDownload).path(), 'utf8');
  assert.match(report, /Baris 4 dilewati · duplikat baris 2/);
  assert.match(report, /RS_UKP · 2 draf terkonfirmasi dari 2 baris/);
  scenario = 'success';
  assert.deepEqual(navigation, ['RS', 'UKP', 'Add', 'RS', 'UKP', 'Add']);
  assert.equal(home.url(), dashboard);
  assert.equal(await web.getByRole('link', { name: 'Isi iLogbook', exact: true }).count(), 0);
  await web.getByLabel('Dari baris').selectOption('4');
  await web.getByLabel('Sampai baris').selectOption('4');
  await click('Simpan otomatis · 1 draf');
  await web.getByText(/1 draf terkonfirmasi/).waitFor();
  assert.deepEqual(saves.slice(initial), ['000011', '000022', '000011']);
  await web.getByLabel('Dari baris').selectOption('2');
  await web.getByLabel('Sampai baris').selectOption('3');
  scenario = 'expired';
  await click('Simpan otomatis · 2 draf');
  await web.getByText(/Sesi berakhir/).waitFor();
  assert.equal(saves.length, initial + 3);
  scenario = 'addDraft';
  await click('Simpan otomatis · 2 draf');
  await click('Hentikan antrean');
  await web.getByText(/Antrean dihentikan/).waitFor();
  assert.equal(saves.length, initial + 3);
  await click('PKM_UKP');
  await click('Simpan otomatis · 1 draf');
  await web.getByText(/1 draf terkonfirmasi/).waitFor();
  assert.deepEqual(navigation.slice(-2), ['PKM-UKP', 'AddPKM']);
  assert.equal(saves.at(-1), '000033');
  scenario = 'success';
  for (const code of ['RS_TM', 'PKM_TM', 'PKM_UKM']) {
    await click(code);
    assert.equal(await web.getByText(/1 draf terkonfirmasi/).count(), 0);
    await click('Simpan otomatis · 1 draf');
    await web.getByText(/1 draf terkonfirmasi/).waitFor();
    assert.equal(navigation.at(-1), code);
    assert.equal(saves.at(-1), code === 'PKM_UKM' ? 'Kegiatan uji|Tes|Demo' : code + '|Dokter Uji|ASD|Simulasi');
  }
  console.log('All five dashboard routes, TM DPJP, initials and UKM fields passed');
  await connection.getByText('Putuskan koneksi').click();
  await web.getByText('Koneksi ditutup.').waitFor();
  await home.locator('html[data-fwt-filling]').waitFor({ state: 'detached', timeout: 4000 });
  console.log('Linked dashboard drafts, session expiry, cancellation and disconnect passed');
  console.log('Queue, cancellation, exact draft confirmation, duplicate prevention and safe stops passed');
} finally {
  await browser.close();
}
