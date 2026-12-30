import assert from 'node:assert/strict';
import test from 'node:test';
import { decodeChat, MAX_CHAT_LENGTH } from '../src/components/tools/video-room/meeting-chat.ts';

const id = '01234567-89ab-cdef-0123-456789abcdef';
const encode = (value) => new TextEncoder().encode(JSON.stringify(value));

test('valid meeting chat ignores a sender name supplied in the message body', () => {
  assert.deepEqual(decodeChat(encode({ id, text: '  Halo peserta!  ', sender: 'Ignored' })), { id, text: 'Halo peserta!' });
});

test('discards malformed and oversized chat packets', () => {
  for (const value of [
    null, { id: 'invalid', text: 'Halo' }, { id, text: '  ' },
    { id, text: 'a'.repeat(MAX_CHAT_LENGTH + 1) },
  ]) assert.equal(decodeChat(encode(value)), null);
  assert.equal(decodeChat(new Uint8Array([255])), null);
  assert.equal(decodeChat(new Uint8Array(3073)), null);
});
