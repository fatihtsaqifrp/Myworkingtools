import assert from 'node:assert/strict';
import test from 'node:test';
import { readSiteBackupFile, validateSiteBackupSnapshot } from '../src/utils/site-data-backup.ts';
import { ITINERARY_STORAGE_KEY } from '../src/utils/itinerary.ts';

function snapshot() {
  return {
    version: 1,
    createdAt: '2026-01-01T00:00:00.000Z',
    data: {
      localStorage: {
        'office.docs.title': JSON.stringify('Rencana'),
        'fatihworkingtools:menstrual-tracker:v1': JSON.stringify([]),
      },
      finance: null,
      research: null,
    },
  };
}

test('validates versioned snapshots and rejects unapproved browser keys', () => {
  assert.deepEqual(validateSiteBackupSnapshot(snapshot()), snapshot());
  const invalid = snapshot();
  invalid.data.localStorage['some-other-site-key'] = JSON.stringify('private');
  assert.throws(() => validateSiteBackupSnapshot(invalid), /kunci browser yang tidak diizinkan/);
});

test('rejects malformed saved values and invalid research pages', () => {
  const malformedStorage = snapshot();
  malformedStorage.data.localStorage['office.docs.title'] = '{bad json';
  assert.throws(() => validateSiteBackupSnapshot(malformedStorage), /office\.docs\.title/);

  const malformedResearch = snapshot();
  malformedResearch.data.research = [{ id: 'doc-1', name: 'Sumber', pages: [{ file: 'a.pdf', page: '1', text: 'teks' }] }];
  assert.throws(() => validateSiteBackupSnapshot(malformedResearch), /Halaman notebook/);
});

test('accepts valid finance data and rejects invalid finance records', () => {
  const valid = snapshot();
  valid.data.finance = {
    id: 'main',
    value: {
      profiles: [{ id: 'p1', name: 'Saya' }],
      entries: [{ id: 'e1', profileId: 'p1', amount: 25 }],
      accounts: [],
      quotes: {},
    },
    updatedAt: '2026-01-01T00:00:00.000Z',
  };
  assert.deepEqual(validateSiteBackupSnapshot(valid), valid);
  valid.data.finance.value.entries = [{ id: 'e1', amount: 25 }];
  assert.throws(() => validateSiteBackupSnapshot(valid), /Transaksi keuangan/);
});


test('includes and validates the versioned To-do and Habit Tracker key in site backups', () => {
  const valid = snapshot();
  valid.data.localStorage['fwt.todo-habits.v1'] = JSON.stringify({ version: 1, tasks: [{ id: 't1', title: 'Tugas', dueDate: '', priority: 'medium', tag: '', done: false }], habits: [{ id: 'h1', name: 'Baca', dates: ['2026-12-08'] }] });
  assert.deepEqual(validateSiteBackupSnapshot(valid), valid);
  valid.data.localStorage['fwt.todo-habits.v1'] = JSON.stringify({ version: 1, tasks: [], habits: [{ id: 'h1', name: '', dates: [] }] });
  assert.throws(() => validateSiteBackupSnapshot(valid), /fwt\.todo-habits\.v1/);
});

test('includes and validates versioned Quick Notes data in site backups', () => {
  const valid = snapshot();
  valid.data.localStorage['fwt.quick-notes.v1'] = JSON.stringify({ version: 1, notes: [{ id: 'n1', title: 'Rapat', body: '# Agenda', tags: ['kerja'], pinned: true, updatedAt: '2026-12-08T10:00:00.000Z' }] });
  assert.deepEqual(validateSiteBackupSnapshot(valid), valid);
  valid.data.localStorage['fwt.quick-notes.v1'] = JSON.stringify({ version: 1, notes: [{ id: 'n1', title: '', body: '', tags: [], pinned: false, updatedAt: '2026-12-08T10:00:00.000Z' }] });
  assert.throws(() => validateSiteBackupSnapshot(valid), /fwt\.quick-notes\.v1/);
});

test('backs up dashboard favorites, recents, and profession with validation', () => {
  const valid = snapshot();
  valid.data.localStorage['fwt.favorites.v1'] = JSON.stringify(['merge']);
  valid.data.localStorage['fwt.recent.v1'] = JSON.stringify(['crop']);
  valid.data.localStorage['fwt.profession.v1'] = JSON.stringify('teacher');
  assert.deepEqual(validateSiteBackupSnapshot(valid), valid);
  valid.data.localStorage['fwt.recent.v1'] = JSON.stringify(Array.from({ length: 9 }, (_, i) => `tool-${i}`));
  assert.throws(() => validateSiteBackupSnapshot(valid), /fwt\.recent\.v1/);
});

test('backs up custom document templates and validates their schema', () => {
  const valid = snapshot();
  valid.data.localStorage['fwt.document-templates.v1'] = JSON.stringify({ version: 1, templates: [{ id: 'custom-1', name: 'Surat saya', body: '<p>{{nama}}</p>' }] });
  assert.deepEqual(validateSiteBackupSnapshot(valid), valid);
  valid.data.localStorage['fwt.document-templates.v1'] = JSON.stringify({ version: 1, templates: [{ id: 'broken id', name: '', body: '' }] });
  assert.throws(() => validateSiteBackupSnapshot(valid), /fwt\.document-templates\.v1/);
});

test('backs up and validates local invoice drafts and number sequence', () => {
  const valid = snapshot();
  valid.data.localStorage['fwt.invoice.v1'] = JSON.stringify({ version: 1, mode: 'invoice', invoiceNumber: 'INV-2026-0001', date: '2026-12-08', seller: 'Toko', sellerAddress: '', sellerTaxId: '', buyer: 'Ayu', buyerAddress: '', items: [{ id: 'i1', name: 'Kopi', quantity: 1, unitPrice: 15000, discountPercent: 0 }], taxPercent: 0, notes: '', logo: null, signature: null });
  valid.data.localStorage['fwt.invoice-sequence.v1'] = JSON.stringify({ version: 1, year: 2026, sequence: 1 });
  assert.deepEqual(validateSiteBackupSnapshot(valid), valid);
  valid.data.localStorage['fwt.invoice.v1'] = JSON.stringify({ version: 1, mode: 'invoice', logo: 'data:text/html;base64,AAAA' });
  assert.throws(() => validateSiteBackupSnapshot(valid), /fwt\.invoice\.v1/);
});

test('backs up and validates versioned daily menstrual logs', () => {
  const valid = snapshot();
  valid.data.localStorage['fwt.menstrual-daily.v1'] = JSON.stringify([{ date: '2026-12-08', flow: 'Sedang', symptoms: ['Kram'], note: '' }]);
  assert.deepEqual(validateSiteBackupSnapshot(valid), valid);
  const malformed = snapshot();
  malformed.data.localStorage['fwt.menstrual-daily.v1'] = JSON.stringify([{ date: '2026-02-30', flow: 'Sedang', symptoms: [], note: '' }]);
  assert.throws(() => validateSiteBackupSnapshot(malformed), /Tanggal catatan harian/);
});

test('backs up and validates versioned study cards', () => {
  const valid = snapshot();
  valid.data.localStorage['fwt.study-cards.v1'] = JSON.stringify([{ id: 'card-1', front: 'Pertanyaan', back: 'Jawaban' }]);
  assert.deepEqual(validateSiteBackupSnapshot(valid), valid);
  valid.data.localStorage['fwt.study-cards.v1'] = JSON.stringify([{ id: 'card-1', front: '', back: 'Jawaban' }]);
  assert.throws(() => validateSiteBackupSnapshot(valid), /Pertanyaan dan jawaban wajib diisi/);
});

test('preserves itinerary data, including trips saved before checklists and cost categories', () => {
  const backup = snapshot();
  const stop = { id: 's1', day: 1, start: '08:00', end: '09:00', title: 'Sarapan', place: '', cost: 12000, note: '' };
  const legacy = { id: 't1', title: 'Contoh', date: '2026-12-10', days: 1, budget: 20000, stops: [stop] };
  const current = { ...legacy, id: 't2', stops: [{ ...stop, category: 'food', actual: 0 }], tasks: [{ id: 'task1', title: 'Tiket', done: true }] };
  backup.data.localStorage[ITINERARY_STORAGE_KEY] = JSON.stringify([legacy, current]);
  assert.deepEqual(validateSiteBackupSnapshot(backup), backup);
  backup.data.localStorage[ITINERARY_STORAGE_KEY] = JSON.stringify([{ ...current, stops: [{ ...stop, category: 'unknown' }] }]);
  assert.throws(() => validateSiteBackupSnapshot(backup), /Itinerary Perjalanan/);
});

test('reading a backup rejects unreadable JSON with recovery instructions', async () => {
  const file = new File(['{'], 'rusak.json', { type: 'application/json' });
  await assert.rejects(readSiteBackupFile(file), /Pilih file JSON yang diunduh dari Backup lokal/);
  const valid = new File([JSON.stringify(snapshot())], 'backup.json', { type: 'application/json' });
  assert.deepEqual(await readSiteBackupFile(valid), snapshot());
});
