import assert from 'node:assert/strict';
import test from 'node:test';
import {
  hashSiteBackupSnapshot,
  validateSiteBackupSnapshot,
} from '../src/utils/site-data-backup.ts';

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

test('hash is stable across timestamps and object key ordering', async () => {
  const first = snapshot();
  first.data.finance = {
    id: 'main',
    value: {
      profiles: [{ id: 'p1', name: 'Saya' }],
      entries: [{ id: 'e1', profileId: 'p1', amount: 25, optionalValue: undefined }],
      quotes: {},
    },
    updatedAt: '2026-01-01T00:00:00.000Z',
  };
  const second = {
    ...first,
    createdAt: '2026-02-01T00:00:00.000Z',
    data: {
      ...first.data,
      finance: {
        updatedAt: '2026-02-01T00:00:00.000Z',
        value: {
          quotes: {},
          entries: [{ optionalValue: undefined, amount: 25, profileId: 'p1', id: 'e1' }],
          profiles: [{ name: 'Saya', id: 'p1' }],
        },
        id: 'main',
      },
    },
  };
  assert.equal(await hashSiteBackupSnapshot(first), await hashSiteBackupSnapshot(second));
});
