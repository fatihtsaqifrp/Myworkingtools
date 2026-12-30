'use strict';
const $ = id => document.getElementById(id);
let workbook, connected = false, running = false, pending = false, checking = false, events;
let savedId = '';
try { savedId = sessionStorage.getItem('ilogbook.version') || ''; } catch {}
function remember(id) {
  savedId = id;
  try { sessionStorage.setItem('ilogbook.version', id); } catch {}
}
async function request(path, body) {
  const multipart = body instanceof FormData;
  const response = await fetch('/api/' + path, body === undefined ? { headers: path === 'checkpoint' ? { 'x-workbook-id': savedId } : {} } : {
    method: 'POST', headers: multipart ? {} : { 'Content-Type': 'application/json' },
    body: multipart ? body : JSON.stringify(body)
  });
  const result = await response.json().catch(() => null);
  if (!response.ok || !result?.ok) throw new Error(result?.error || 'Layanan lokal tidak tersedia. Buka ulang aplikasi.');
  return result;
}
function log(text) {
  $('logs').textContent = (text + '\n' + $('logs').textContent).slice(0, 12000);
}
function update() {
  const info = workbook?.summary[$('sheet').value];
  const from = +$('from').value, to = +$('to').value;
  const inRange = n => n >= from && n <= to;
  const review = info?.needsReview.filter(inRange) || [];
  const errors = info?.errors.filter(item => inRange(item.row)) || [];
  const rangeOK = Number.isInteger(from) && Number.isInteger(to) && from >= 2 && to >= from && to <= info?.lastRow;
  const warnings = errors.map(item => 'Baris ' + item.row + ' · ' + item.errors.join(', '));
  if (info && !rangeOK) warnings.push('Pilih rentang antara baris 2 dan ' + info.lastRow + '.');
  if (review.length) warnings.push('Periksa label MASTER_ICD10 di baris ' + review.join(', ') + '. Hanya draf yang tersedia.');
  $('warning').textContent = warnings.join('\n');
  $('mode').options[1].disabled = !!review.length;
  if (review.length) $('mode').value = 'draft';
  $('run').textContent = $('mode').value === 'draft' ? 'Simpan draf' : 'Kirim final';
  $('run').disabled = pending || running || !connected || !rangeOK || !!errors.length;
  $('run').hidden = running;
  $('stop').hidden = !running;
  $('login').disabled = $('file').disabled = $('logout').disabled = pending || running;
  $('work').disabled = pending || running || !info;
}
function selectSheet() {
  const info = workbook.summary[$('sheet').value];
  $('from').value = 2;
  $('to').value = info?.lastRow || 2;
  $('mode').value = 'draft';
  update();
}
async function check() {
  if (checking || pending) return;
  checking = true;
  try {
    if (!workbook && savedId) {
      const id = savedId;
      const snapshot = await request('checkpoint');
      if (id !== savedId || pending) return;
      loadWorkbook(snapshot);
      const p = snapshot.progress;
      if (p) log(p.sheet + ' · ' + p.processed + '/' + p.total + ' diproses, gagal/sebagian: ' + p.failed + '. Periksa hasil sebelum mengulang.');
    }
    const result = await request('login/status');
    if (result.logged && !connected) log('Login terdeteksi. Pilih rentang baris untuk melanjutkan.');
    connected = result.logged;
    running = result.running;
    $('status').textContent = connected ? 'Terhubung ke iLogbook' : result.opened ? 'Menunggu login di situs resmi' : 'Belum terhubung';
    if (!events || events.readyState === EventSource.CLOSED) {
      events = new EventSource('/api/events');
      events.onmessage = e => {
        const item = JSON.parse(e.data);
        log(item.t + ' · ' + item.msg);
        if (/^Selesai|^Otomasi dihentikan/.test(item.msg)) void check();
      };
    }
  } catch {
    connected = false;
    $('status').textContent = 'Panel terputus. Periksa aplikasi di laptop.';
  } finally { checking = false; update(); }
}
async function perform(action) {
  if (pending) return;
  pending = true; update(); $('error').textContent = '';
  try { await action(); }
  catch (error) { $('error').textContent = error.message; }
  finally { pending = false; update(); await check(); }
}
$('login').onclick = () => perform(() => request('local/open', {}));
$('file').onchange = () => perform(async () => {
  const file = $('file').files[0];
  if (!file) return;
  remember('');
  workbook = null;
  $('sheet').replaceChildren();
  const form = new FormData();
  form.append('file', file);
  loadWorkbook(await request('upload', form));
  log('Workbook dibaca di laptop.');
});
function loadWorkbook(result) {
  workbook = result;
  remember(result.workbookId);
  $('sheet').replaceChildren();
  for (const [name, info] of Object.entries(workbook.summary)) {
    if (info.total) $('sheet').add(new Option(name + ' · ' + info.total + ' baris', name));
  }
  if (!$('sheet').value) throw new Error('Workbook belum memiliki baris data.');
  selectSheet();
}
$('sheet').onchange = selectSheet;
for (const key of ['from','to','mode']) $(key).oninput = update;
$('run').onclick = () => {
  const sheet = $('sheet').value, from = +$('from').value, to = +$('to').value, dryRun = $('mode').value === 'draft';
  if ($('run').disabled || !confirm(sheet + ' · baris ' + from + '–' + to + '\n' + (dryRun ? 'Simpan draf di iLogbook?' : 'Kirim FINAL ke iLogbook?'))) return;
  perform(async () => {
    await request('run', { sheet, from, to, dryRun, confirmFinal: !dryRun, workbookId: workbook.workbookId });
    running = true;
  });
};
$('stop').onclick = () => perform(() => request('stop', {workbookId:savedId}));
$('logout').onclick = () => perform(async () => {
  await request('logout', {});
  remember('');
  events?.close();
  location.reload();
});
check().then(() => setInterval(check, 2500));
