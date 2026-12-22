import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import XLSX from 'xlsx';

const browser = await chromium.launch();
try {
  const ctx = await browser.newContext({ permissions: ['clipboard-read', 'clipboard-write'] });
  const web = await ctx.newPage();
  web.setDefaultTimeout(15000);
  const book = XLSX.utils.book_new();
  const data = {
    tanggal_pelayanan: '2026-10-04',
    no_rekam_medis: '00009123',
    jenis_tindakan: 'Medik',
    jenis_kelamin: 'Perempuan',
    anamnesis: 'Contoh <b>teks</b>\nbaris kedua',
    diagnosis: 'Dyspepsia',
    sumber_data: 'Rawat Jalan',
    rahasia: 'IGNORED',
  };
  XLSX.utils.book_append_sheet(book, XLSX.utils.json_to_sheet([data]), 'RS_UKP');
  const click = (name) => web.getByText(name, { exact: true }).first().click();
  await web.goto(process.env.BASE_URL || 'http://localhost:17845');
  await click('Kesehatan');
  await click('iLogbook · Catatan & Isian');
  await web.locator('#ilog-note').waitFor();
  await web
    .locator('main input[type=file]')
    .last()
    .setInputFiles({
      name: 'synthetic.xlsx',
      mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      buffer: XLSX.write(book, { type: 'buffer', bookType: 'xlsx' }),
    });
  const href = await web.getByRole('link', { name: 'Isi iLogbook', exact: true }).getAttribute('href');
  assert(href.startsWith('javascript:'));
  assert(!href.includes(data.no_rekam_medis));
  await click('Pratinjau dan salin per baris');
  await web.getByRole('button', { name: 'Salin untuk isi otomatis' }).click();
  await web.getByText(/Baris 2 disalin/).waitFor();
  const text = await web.evaluate(() => navigator.clipboard.readText());
  const packet = JSON.parse(text);
  assert.equal(packet.row.no_rekam_medis, data.no_rekam_medis);
  assert(!text.includes(data.rahasia));
  console.log('Bookmark length', href.length);

  // Isolated browser with every HTTP request intercepted. No interaction with a live account.
  const test = await browser.newContext({ serviceWorkers: 'block' });
  await test.route('**/*', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: `<!doctype html><form onsubmit="window.submitted=true;return false">
    <input type="date">
    <input placeholder="Nomor Rekam Medis">
    <button type="button" aria-controls="options" onclick="document.querySelector('ul').hidden=false">Pilih jenis tindakan</button>
    <ul hidden id="options"><li onclick="this.parentNode.previousElementSibling.textContent=this.textContent">Medik</li></ul>
    <select name="sumber_data"><option value="">Pilih</option><option>Rawat Jalan</option></select>
    <input type="radio" name="gender" id="FEMALE">
    <textarea placeholder="keluhan utama"></textarea>
    <div class="options-multi-diagnosis"><input placeholder="search"><div role="option" onclick="this.dataset.picked='yes';this.setAttribute('aria-selected','true')">Dyspepsia</div></div>
    <button onclick="window.submitted=true">Kirim Data</button>
    </form>`,
    }),
  );
  const form = await test.newPage();
  const target = 'https://internsip-logbook.kemkes.go.id/peserta/ukpAdd?typeStase=RS';
  await form.goto(target);
  const run = async (data) => {
    let answer;
    const done = new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error('No completion message')), 10000);
      answer = async (dialog) => {
        if (dialog.type() === 'prompt') return dialog.accept(data);
        clearTimeout(timeout);
        const message = dialog.message();
        await dialog.dismiss();
        resolve(message);
      };
      form.on('dialog', answer);
    });
    try {
      await form.evaluate((address) => {
        location.href = address;
      }, href);
      return await done;
    } finally {
      form.off('dialog', answer);
    }
  };
  assert.match(await run(JSON.stringify({ ...packet, sheet: 'PKM_UKP' })), /berbeda/);
  assert.match(await run(JSON.stringify({ ...packet, time: 0 })), /kedaluwarsa/);
  assert.equal(await form.locator('textarea').inputValue(), '');
  const summary = await run(text);
  console.log(summary);
  assert.match(summary, /7 isian/);
  assert.equal(await form.locator('textarea').inputValue(), data.anamnesis);
  assert.equal(await form.locator('input[type=date]').inputValue(), data.tanggal_pelayanan);
  assert.equal(await form.locator('input[placeholder*="Rekam"]').inputValue(), data.no_rekam_medis);
  assert.equal(await form.locator('select').inputValue(), data.sumber_data);
  assert(await form.locator('#FEMALE').isChecked());
  assert.equal(await form.locator('[role=option]').getAttribute('data-picked'), 'yes');
  assert.equal(await form.locator('[aria-controls]').innerText(), data.jenis_tindakan);
  assert.match(await run(JSON.stringify({ ...packet, row: { ...packet.row, no_rekam_medis: '999' } })), /Periksa nomor/);
  assert.equal(await form.evaluate(() => !!window.submitted), false);
  for (const [sheet, path] of [
    ['PKM_UKP', 'ukpAdd'],
    ['PKM_TM', 'medicalTreatmentAdd'],
    ['RS_TM', 'medicalTreatmentAdd'],
    ['PKM_UKM', 'ukmAdd'],
  ]) {
    await form.goto(
      'https://internsip-logbook.kemkes.go.id/peserta/' + path + '?typeStase=' + (sheet.startsWith('RS') ? 'RS' : 'PKM'),
    );
    await form.setContent(`<input placeholder="Nomor Rekam Medis"><input placeholder="judul">
      <button type="button" onclick="document.querySelector('section').hidden=false">Tanggal pelayanan</button>
      <section hidden><div class="vc-title">September 2026</div>
      <button type="button" class="vc-arrow vc-next" onclick="document.querySelector('.vc-title').textContent='Oktober 2026'">Next</button>
      <div class="vc-day id-2026-10-04"><button type="button" class="vc-day-content" onclick="this.dataset.picked='yes';document.querySelector('button').textContent='04/10/2026'">4</button></div></section>`);
    const summary = await run(
      JSON.stringify({
        ...packet,
        sheet,
        row: { no_rekam_medis: '00001', judul: 'Simulasi', tanggal_pelayanan: '2026-10-04' },
      }),
    );
    assert.match(summary, /2 isian/);
    assert.equal(await form.locator('.vc-day-content').getAttribute('data-picked'), 'yes');
  }
  console.log('Simulated date picker passed on all four other forms');
  await form.goto(target);
  for (const [status, id] of [
    ['Rujuk', 'yes'],
    ['Tidak rujuk', 'no'],
  ]) {
    await form.setContent(`<input placeholder="Rekam Medis">
      <input hidden type="radio" name="other" id="yes"><label for="yes">Rujuk</label>
      <input hidden type="radio" name="other" id="no"><label for="no">Tidak rujuk</label>`);
    const reply = await run(JSON.stringify({ ...packet, row: { no_rekam_medis: '001', status_rujukan: status } }));
    assert.match(reply, /2 isian/);
    assert.equal(await form.locator('input:checked').getAttribute('id'), id);
  }
  await form.setContent(
    `<input placeholder="Rekam Medis"><label><input type="radio" name="rujukan" value="true" onclick="return false">Rujuk</label>`,
  );
  assert.match(
    await run(JSON.stringify({ ...packet, row: { no_rekam_medis: '001', status_rujukan: 'Rujuk' } })),
    /belum terkonfirmasi/,
  );
  console.log('Referral labels, both choices and rejected clicks passed');
  await form.goto('https://example.invalid/peserta/ukpAdd?typeStase=RS');
  assert.match(await run(text), /Login lalu/);
  console.log('Autofill OK, no submit, wrong form, stale data, different record and foreign origin rejected');
} finally {
  await browser.close();
}
