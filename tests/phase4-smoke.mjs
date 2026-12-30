import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import XLSX from 'xlsx';

// Local production server and iLogbook sidecar, plus Vite for the fake room.
const base = process.env.BASE_URL || 'http://127.0.0.1:17845';
const browser = await chromium.launch();
try {
  const context = await browser.newContext({ serviceWorkers: 'block' });
  context.setDefaultTimeout(8000);
  const p = await context.newPage();
  const errors = [];
  p.on('pageerror', e => errors.push(e.message));
  await p.goto(base);
  assert.match(await p.locator('footer a[href*="feature.yml"]').getAttribute('href'), /issues\/new\?template=feature.yml$/);
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, XLSX.utils.json_to_sheet([{
    tanggal_pelayanan: '2026-05-01', jenis_tindakan: 'Medik', no_rekam_medis: '000011', diagnosis: 'Dyspepsia',
  }]), 'RS_UKP');
  const file = { name: 'test.xlsx', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    buffer: XLSX.write(book, { bookType: 'xlsx', type: 'buffer' }) };
  const api = base + '/api/ilogbook/';
  const panel = base + '/ilogbook-automation/';
  await p.goto(panel);
  await p.locator('#file').setInputFiles(file);
  await p.waitForFunction(() => sessionStorage.getItem('ilogbook.version'));
  const id = await p.evaluate(() => {
    document.querySelector('#aiConsent').checked = true;
    document.querySelector('#patientNotes textarea').dispatchEvent(new Event('input'));
    return sessionStorage.getItem('ilogbook.version');
  });
  assert.equal(await p.locator('#aiConsent').isChecked(), false);
  const headers = { 'x-workbook-id': id };
  assert.equal((await context.request.get(api+'checkpoint',{headers})).status(),200);
  const isolated = await browser.newContext();
  assert.equal((await isolated.request.get(api+'checkpoint',{headers})).status(),409);
  await isolated.close();
  const data = { workbookId:id, sheet:'RS_UKP', dryRun:false };
  assert.equal((await context.request.post(api+'run',{data})).status(),400);
  assert.equal((await context.request.post(api+'ai/generate',{data})).status(),400);
  await context.setOffline(true);
  await p.evaluate(() => restore());
  assert.equal(await p.locator('#run').isDisabled(),true);
  await context.setOffline(false);
  await p.reload();
  await p.waitForFunction(() => document.querySelector('#sheet').value === 'RS_UKP');
  assert(await p.locator('#dry').isChecked());
  // A failed download after a successful export must not append the rows twice.
  let exports = 0, downloads = 0;
  await p.route('**/api/ilogbook/ai/export', route => {
    exports++;
    return route.fulfill({ json: { ok:true, workbookId:id, added:1, summary:{ RS_UKP:{ total:2 } } } });
  });
  await p.route('**/api/ilogbook/ai/download', route => {
    downloads++;
    return downloads === 1 ? route.abort() : route.fulfill({body:file.buffer,contentType:file.mimeType});
  });
  await p.evaluate(async () => {
    aiDraft={sheet:'RS_UKP',rows:[{data:{},errors:[]}]};
    aiValidated=true;
    await downloadAIDraft();
    await downloadAIDraft();
  });
  assert.equal(exports,1);
  assert.equal(downloads,2);
  const second = await context.newPage();
  await second.goto(panel);
  await second.locator('#file').setInputFiles(file);
  await second.waitForFunction(() => sessionStorage.getItem('ilogbook.version'));
  assert.equal((await context.request.post(api+'run',{data})).status(),409);
  assert.equal((await context.request.get(api+'checkpoint',{headers})).status(),409);
  assert.deepEqual(errors,[]);
  await p.route('**/VideoRoomTool.tsx*', route => route.fulfill({contentType:'application/javascript',body:`
    import React from '/node_modules/.vite/deps/react.js';
    export default function Room({onConnectionChange,minimized}){
      React.useEffect(()=>{window.mounts=(window.mounts||0)+1;onConnectionChange(true)},[]);
      return React.createElement('output',{id:'fake'},minimized?'mini':'room')
    }`}));
  await p.goto((process.env.VITE_URL || 'http://localhost:17847')+'/?videoRoom');
  await p.waitForFunction(() => history.state?.meetingView === 'room');
  const mounts = await p.evaluate(() => window.mounts);
  await p.goBack();
  await p.waitForFunction(() => document.querySelector('#fake')?.textContent === 'mini');
  await p.goForward();
  await p.waitForFunction(() => document.querySelector('#fake')?.textContent === 'room');
  assert.equal(await p.evaluate(() => window.mounts), mounts);
  console.log('Footer, consent, offline retry, reload, tab conflicts, isolation and simulated room navigation passed.');
} finally { await browser.close(); }
