import { requireMaster } from '../src/utils/ilogbook-master.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readTable, mapDraft, readIlogbookResponse } from '../src/utils/ilogbook.ts';

const table = `[01/01/26] Pengirim: percakapan yang diabaikan
| tanggal_pelayanan | no_rekam_medis | kategori_pasien | anamnesis | status_rujukan |
| --- | --- | --- | --- | --- |
| 2026-01-01 | 000012 | Bayi / Anak | Awal<br>

<br>akhir | Rawat Inap / Observasi IGD |`;

test('multiline chat table preserves text and maps by header without inferring referral', () => {
  const source = readTable(table);
  const { row, warnings } = mapDraft(source, ['no_rekam_medis', 'kategori_pasien', 'anamnesis', 'status_rujukan', 'status_perawatan'], {
    kategori_pasien: ['Bayi-Anak'], status_rujukan: ['Rujuk', 'Tidak rujuk'],
  });
  assert.deepEqual(row, {
    no_rekam_medis: '000012', kategori_pasien: 'Bayi-Anak', anamnesis: 'Awal\n\nakhir',
    status_rujukan: '', status_perawatan: 'Rawat Inap / Observasi IGD',
  });
  assert.equal(warnings.length, 1);
});

test('free text and malformed or multiple patient rows are distinct', () => {
  assert.equal(readTable('S: catatan'), null);
  assert.throws(() => readTable(table + '\n| baris lain |'));
  assert.throws(() => readTable(table.replace(' | 000012', '')));
});

test('flags only labels absent from the master and never substitutes a similar diagnosis', () => {
  const input = { diagnosis: 'dyspepsia ; Nonexistent test label', diagnosis_banding: 'Functional dyspepsia ; Typhoid fever' };
  const { row, rejected } = mapDraft(input, Object.keys(input), { diagnosis: ['Nonexistent test label'] });
  assert.deepEqual(row, { diagnosis: 'Dyspepsia', diagnosis_banding: 'Typhoid fever' });
  assert.deepEqual(rejected, ['diagnosis · Nonexistent test label', 'diagnosis_banding · Functional dyspepsia']);
  assert.throws(() => requireMaster(input, 'Baris 2'), /Baris 2 .*MASTER_ICD10.*diagnosis_banding/);
  assert.deepEqual(requireMaster(row, 'Baris 2'), row);
});

test('HTML from a proxy never exposes a JSON parse error', async () => {
  for (const status of [200, 502, 504]) {
    const response = new Response('<!DOCTYPE html><title>Bad gateway</title>', {status});
    await assert.rejects(readIlogbookResponse(response), new RegExp('HTTP ' + status));
  }
});

test('preserves structured errors and CAPTCHA payloads', async () => {
  const failure = {ok: false, upstreamStatus: 403, error: 'Koneksi ditolak'};
  assert.deepEqual(await readIlogbookResponse(Response.json(failure, {status: 424})), failure);
  const success = {ok: true, captcha: 'example'};
  assert.deepEqual(await readIlogbookResponse(Response.json(success)), success);
});

test('portal fever labels survive Gemini mapping and master checks in both fields', () => {
  for (const label of ['Other specified fever', 'Fever, unspecified']) {
    const input = { diagnosis: label, diagnosis_banding: label };
    const { row, rejected } = mapDraft(input, Object.keys(input), {});
    assert.deepEqual(rejected, []);
    assert.deepEqual(requireMaster(row, 'Baris 4'), input);
  }
});
