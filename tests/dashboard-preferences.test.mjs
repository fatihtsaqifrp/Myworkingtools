import test from 'node:test';
import assert from 'node:assert/strict';
import { readToolIds, rankToolMatch, toolMatchesProfession } from '../src/utils/dashboard-preferences.mjs';
import { resolveToolIntent } from '../src/utils/tool-intent.ts';

test('reads only unique known tool ids and caps recents', () => {
  assert.deepEqual(readToolIds('["merge","merge","unknown","crop"]', ['merge','crop'], 1), ['merge']);
  assert.deepEqual(readToolIds('{broken', ['merge']), []);
});
test('fuzzy ranking favors exact and prefix matches, rejects unrelated words', () => {
  assert.ok(rankToolMatch('Password Generator', 'Create passwords', 'Tools', 'pass gen') > 0);
  assert.equal(rankToolMatch('Password Generator', 'Create passwords', 'Tools', 'weather'), 0);
});
test('search distinguishes directions and keeps itinerary typo support', () => {
  assert.ok(rankToolMatch('PDF ke gambar', '', 'PDF', 'PDF ke gambar') > rankToolMatch('Gambar ke PDF', '', 'PDF', 'PDF ke gambar'));
  assert.ok(rankToolMatch('Image to PDF', '', 'PDF', 'image-to-pdf') > rankToolMatch('PDF to Image', '', 'PDF', 'image-to-pdf'));
  assert.ok(rankToolMatch('Itinerary', '', '', 'itenerari') > 0);
});
test('specific search actions resolve to existing tabs without interpreting unrelated searches', () => {
  assert.deepEqual(resolveToolIntent('Impor CSV Perusahaan'), { toolId: 'finance-business', section: 'csv-import' });
  assert.deepEqual(resolveToolIntent('Personal PDF report'), { toolId: 'finance-personal', section: 'reports' });
  assert.deepEqual(resolveToolIntent('Buat spreadsheet'), { toolId: 'office-suite', tab: 'sheets' });
  assert.deepEqual(resolveToolIntent('Create presentation'), { toolId: 'office-suite', tab: 'slides' });
  assert.deepEqual(resolveToolIntent('Kalkulator dosis'), { toolId: 'clinical-calculator', module: 'dose' });
  assert.deepEqual(resolveToolIntent('Due date calculator'), { toolId: 'clinical-calculator', module: 'pregnancy' });
  assert.equal(resolveToolIntent('CSV'), undefined);
  assert.equal(resolveToolIntent('Office Suite'), undefined);
  assert.equal(resolveToolIntent('laporan pribadi perusahaan'), undefined);
});
test('profession suggestions never change tool availability', () => {
  assert.equal(toolMatchesProfession({ group: 'Kesehatan' }, 'health'), true);
  assert.equal(toolMatchesProfession({ group: 'PDF' }, 'health'), false);
  assert.equal(toolMatchesProfession({ group: 'PDF' }, 'unknown'), false);
});
