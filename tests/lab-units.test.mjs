import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { convertLabValue } from '../src/utils/lab-units.mjs';

const data = JSON.parse(await readFile(new URL('../src/data/lab-units.json', import.meta.url)));
const analyte = (id) => data.analytes.find((item) => item.id === id);

test('converts the published example values', () => {
  assert.ok(Math.abs(convertLabValue(100, analyte('glucose'), 'mgdl', 'mmoll') - 5.55) < 0.01);
  assert.ok(Math.abs(convertLabValue(1, analyte('creatinine'), 'mgdl', 'umoll') - 88.4) < 0.1);
  assert.ok(Math.abs(convertLabValue(200, analyte('cholesterol'), 'mgdl', 'mmoll') - 5.17) < 0.01);
  assert.equal(convertLabValue(14, analyte('hemoglobin'), 'gdl', 'gl'), 140);
  assert.ok(Math.abs(convertLabValue(6.5, analyte('hba1c'), 'ngsp', 'ifcc') - 48) < 0.5);
});

test('rejects invalid values and unknown units', () => {
  assert.throws(() => convertLabValue(-1, analyte('glucose'), 'mgdl', 'mmoll'), RangeError);
  assert.throws(() => convertLabValue(Infinity, analyte('glucose'), 'mgdl', 'mmoll'), RangeError);
  assert.throws(() => convertLabValue(1, analyte('glucose'), 'missing', 'mmoll'), RangeError);
});
