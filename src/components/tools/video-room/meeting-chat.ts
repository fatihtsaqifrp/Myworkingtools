import { useEffect, useRef, useState } from 'react';
import { ConnectionState, RoomEvent, type RemoteParticipant, type Room } from 'livekit-client';

export const CHAT_TOPIC = 'fwt.meeting-chat.v1';
export const MAX_CHAT_LENGTH = 500;
const MAX_MESSAGES = 100;
const MAX_PACKET_BYTES = 3072;
const idFormat = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type ChatPacket = { id: string; text: string };
export type ChatMessage = { id: string; sender: string; text: string; at: number; own: boolean };

export function decodeChat(data: Uint8Array): ChatPacket | null {
  if (data.byteLength > MAX_PACKET_BYTES) return null;
  try {
    const packet = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(data));
    if (typeof packet?.id !== 'string' || !idFormat.test(packet.id) ||
        typeof packet.text !== 'string' || packet.text.length > MAX_CHAT_LENGTH) return null;
    const text = packet.text.trim();
    return text ? { id: packet.id, text } : null;
  } catch { return null; }
}

export function useMeetingChat(room: Room, connected: boolean, visible: boolean) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [unread, setUnread] = useState(0);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const shown = useRef(visible);
  const busy = useRef(false);
  const generation = useRef(0);

  useEffect(() => {
    shown.current = visible;
    if (visible) setUnread(0);
  }, [visible]);

  useEffect(() => {
    if (!connected) {
      setMessages([]);
      setDraft('');
      setUnread(0);
      setError('');
      setSending(false);
      busy.current = false;
      return;
    }
    const recent = new Map<string, { count: number; until: number }>();
    const seen = new Set<string>();
    function receive(data: Uint8Array, sender?: RemoteParticipant, _kind?: unknown, topic?: string) {
      if (topic !== CHAT_TOPIC || !sender || !room.remoteParticipants.has(sender.identity)) return;
      const now = Date.now();
      const rate = recent.get(sender.identity);
      if (!rate || rate.until <= now) recent.set(sender.identity, { count: 1, until: now + 5000 });
      else if (++rate.count > 8) return;
      const packet = decodeChat(data);
      if (!packet) return;
      const id = sender.identity + ':' + packet.id;
      if (seen.has(id)) return;
      seen.add(id);
      if (seen.size > MAX_MESSAGES * 2) {
        const first = seen.values().next().value;
        if (first) seen.delete(first);
      }
      setMessages((items) => [...items, { ...packet, id, sender: sender.name || 'Peserta', at: now, own: false }].slice(-MAX_MESSAGES));
      if (!shown.current) setUnread((count) => Math.min(count + 1, 100));
    }
    const forget = (sender: RemoteParticipant) => recent.delete(sender.identity);
    room.on(RoomEvent.DataReceived, receive);
    room.on(RoomEvent.ParticipantDisconnected, forget);
    return () => {
      generation.current++;
      room.off(RoomEvent.DataReceived, receive);
      room.off(RoomEvent.ParticipantDisconnected, forget);
    };
  }, [room, connected]);

  async function send() {
    const text = draft.trim();
    if (!text || text.length > MAX_CHAT_LENGTH || busy.current || room.state !== ConnectionState.Connected) return;
    const session = generation.current;
    const packet = { id: crypto.randomUUID(), text };
    busy.current = true;
    setSending(true);
    setError('');
    try {
      await room.localParticipant.publishData(new TextEncoder().encode(JSON.stringify(packet)), { reliable: true, topic: CHAT_TOPIC });
      if (session !== generation.current) return;
      setMessages((items) => [...items, { ...packet, sender: 'Anda', at: Date.now(), own: true }].slice(-MAX_MESSAGES));
      setDraft((current) => current === draft ? '' : current);
    } catch {
      if (session === generation.current) setError('Pesan belum terkirim. Coba lagi setelah koneksi pulih.');
    } finally {
      if (session === generation.current) { busy.current = false; setSending(false); }
    }
  }

  return { messages, draft, setDraft, unread, sending, error, send };
}
