import test from 'node:test';
import assert from 'node:assert/strict';
import { readTable, mapDraft, unknownLabels } from '../src/utils/ilogbook.ts';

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
  const row = { diagnosis: 'Alpha ; Beta', diagnosis_banding: 'Gamma' };
  assert.deepEqual(unknownLabels(row, ['alpha', 'Beta 1', 'Gamma']), ['Beta']);
  assert.equal(row.diagnosis, 'Alpha ; Beta');
});
