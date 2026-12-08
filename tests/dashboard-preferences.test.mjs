import test from 'node:test';
import assert from 'node:assert/strict';
import { readToolIds, rankToolMatch, toolMatchesProfession } from '../src/utils/dashboard-preferences.mjs';

test('reads only unique known tool ids and caps recents', () => {
  assert.deepEqual(readToolIds('["merge","merge","unknown","crop"]', ['merge','crop'], 1), ['merge']);
  assert.deepEqual(readToolIds('{broken', ['merge']), []);
});
test('fuzzy ranking favors exact and prefix matches, rejects unrelated words', () => {
  assert.ok(rankToolMatch('Password Generator', 'Create passwords', 'Tools', 'pass gen') > 0);
  assert.equal(rankToolMatch('Password Generator', 'Create passwords', 'Tools', 'weather'), 0);
});
test('profession suggestions never change tool availability', () => {
  assert.equal(toolMatchesProfession({ group: 'Kesehatan' }, 'health'), true);
  assert.equal(toolMatchesProfession({ group: 'PDF' }, 'health'), false);
  assert.equal(toolMatchesProfession({ group: 'PDF' }, 'unknown'), false);
});
