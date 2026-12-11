import { useEffect, useRef, useState } from 'react';

export type RoomType = 'clipboard' | 'multiplayer-game';
export type Membership = { roomCode: string; playerId: string; token: string };
export type LivePlayer = { id: string; name: string; avatar: string; connected: boolean };
export type Presence = { hostId: string; players: LivePlayer[]; expiresAt: number; serverTime: number };
export type Relay = { from: string; at: number; expiresAt: number; payload: Record<string, unknown> };

export function inviteCode(type: RoomType) {
  return new URL(location.href).searchParams.get(type === 'clipboard' ? 'liveClipboard' : 'liveGame') ?? '';
}

export function inviteUrl(type: RoomType, code: string, hash = '') {
  const url = new URL('/', location.origin);
  url.searchParams.set(type === 'clipboard' ? 'liveClipboard' : 'liveGame', code);
  url.hash = hash;
  return url.href;
}

async function request<T>(path: string, body: object, room?: Membership): Promise<T> {
  const response = await fetch('/api/live/rooms' + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(room && { Authorization: 'Bearer ' + room.token }) },
    body: JSON.stringify(body),
    cache: 'no-store',
    signal: AbortSignal.timeout(12_000),
  });
  const value = await response.json();
  if (!response.ok) throw new Error(value.error);
  return value as T;
}

export function enterRoom(type: RoomType, code: string, profile: { name?: string; avatar?: string; proof?: string } = {}) {
  return request<Membership>(code ? '/' + encodeURIComponent(code) + '/join' : '', { type, ...profile });
}

export function postEvent(room: Membership, payload: object) {
  return request<{ expiresAt: number }>('/' + room.roomCode + '/events', payload, room);
}

export function exitRoom(room: Membership, close = false) {
  return request('/' + room.roomCode + (close ? '/close' : '/leave'), {}, room);
}

export function useRoomStream(room: Membership | null, onRelay: (event: Relay) => void, onClose: () => void) {
  const currentPresence = useRef<Presence | null>(null);
  const [presence, setPresence] = useState<Presence | null>(null);
  const [connected, setConnected] = useState(false);
  const callbacks = useRef({ onRelay, onClose });
  callbacks.current = { onRelay, onClose };

  useEffect(() => {
    setConnected(false);
    setPresence(null);
    currentPresence.current = null;
    if (!room) return;
    const controller = new AbortController();
    let retry: ReturnType<typeof setTimeout>;
    const stop = () => {
      if (controller.signal.aborted) return;
      setConnected(false);
      callbacks.current.onClose();
    };
    const connect = async () => {
      try {
        const response = await fetch('/api/live/rooms/' + room.roomCode + '/stream', {
          headers: { Authorization: 'Bearer ' + room.token, Accept: 'text/event-stream' },
          cache: 'no-store',
          signal: controller.signal,
        });
        if ([401, 403, 404].includes(response.status)) return stop();
        if (!response.ok || !response.body) throw new Error('offline');
        const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
        try {
          let buffer = '';
          while (!controller.signal.aborted) {
            const { value, done } = await reader.read();
            if (done) break;
            buffer += value;
            let end = buffer.indexOf('\n\n');
            while (end >= 0) {
              const frame = buffer.slice(0, end);
              buffer = buffer.slice(end + 2);
              const data = frame.slice(frame.indexOf('\ndata: ') + 7);
              if (frame.startsWith('event: closed\n')) return stop();
              if (frame.startsWith('event: presence\n')) {
                const update = JSON.parse(data) as Presence;
                currentPresence.current = update;
                setPresence(update);
                setConnected(true);
              }
              if (frame.startsWith('event: relay\n')) callbacks.current.onRelay(JSON.parse(data) as Relay);
              end = buffer.indexOf('\n\n');
            }
            if (buffer.length > 600_000) throw new Error('size');
          }
        } finally {
          await reader.cancel().catch(() => {});
          reader.releaseLock();
        }
      } catch { /* Retry while this membership is mounted. */ }
      if (!controller.signal.aborted) {
        setConnected(false);
        retry = setTimeout(() => void connect(), 1000);
      }
    };
    void connect();
    return () => {
      clearTimeout(retry);
      controller.abort();
    };
  }, [room]);

  return { presence, connected, currentPresence };
}
