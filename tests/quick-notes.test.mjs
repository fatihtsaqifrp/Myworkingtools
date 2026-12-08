import test from 'node:test';
import assert from 'node:assert/strict';
import { parseQuickNotes, searchNotes, validateQuickNotes } from '../src/utils/quick-notes.mjs';

const note = (id, title, pinned = false, updatedAt = '2026-12-08T10:00:00.000Z') => ({ id, title, body: '# Agenda\nDiscuss release', tags: ['meeting'], pinned, updatedAt });

test('validates and safely parses versioned notes and rejects limits/schema errors', () => {
  const data = { version: 1, notes: [note('n1', 'Weekly sync')] };
  assert.equal(validateQuickNotes(data), true);
  assert.deepEqual(parseQuickNotes(JSON.stringify(data)), data);
  assert.deepEqual(parseQuickNotes('{bad'), { version: 1, notes: [] });
  assert.equal(validateQuickNotes({ ...data, notes: [{ ...data.notes[0], title: ' ' }] }), false);
  assert.equal(validateQuickNotes({ ...data, notes: [{ ...data.notes[0], tags: Array(13).fill('tag') }] }), false);
});

test('searches title, body, and tags then sorts pinned and recently changed notes first', () => {
  const notes = [note('old', 'Old', false, '2026-12-01T10:00:00.000Z'), note('pin', 'Pinned', true), note('recent', 'Release notes', false, '2026-12-08T12:00:00.000Z')];
  assert.deepEqual(searchNotes(notes, '').map((item) => item.id), ['pin', 'recent', 'old']);
  assert.deepEqual(searchNotes(notes, 'agenda').map((item) => item.id), ['pin', 'recent', 'old']);
  assert.deepEqual(searchNotes(notes, 'meeting').length, 3);
  assert.deepEqual(searchNotes(notes, 'missing'), []);
});

test('rejects unsafe-length fields and unparseable timestamps', () => {
  const valid = { version: 1, notes: [note('n1', 'OK')] };
  assert.equal(validateQuickNotes({ ...valid, notes: [{ ...valid.notes[0], updatedAt: 'invalid' }] }), false);
  assert.equal(validateQuickNotes({ ...valid, notes: [{ ...valid.notes[0], body: 'x'.repeat(20_001) }] }), false);
});
