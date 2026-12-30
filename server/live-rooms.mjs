import { randomBytes, randomInt, randomUUID, timingSafeEqual } from 'node:crypto';
import { isIP } from 'node:net';

const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const ttl = { clipboard: 600_000, 'multiplayer-game': 1_800_000 };
const rooms = new Map();
const attempts = new Map();
const maxEvent = 512 * 1024;
let pendingBodies = 0;
let queuedBytes = 0;
const heartbeat = Buffer.from(': heartbeat\n\n');

function touch(room) {
  room.expiresAt = Date.now() + ttl[room.type];
}

function presence(room) {
  return {
    hostId: room.hostId,
    players: [...room.players.values()].filter(player => player.joined).map(({ id, name, avatar, stream }) => ({
      id, name, avatar, connected: Boolean(stream),
    })),
    expiresAt: room.expiresAt,
    serverTime: Date.now(),
  };
}

function write(player, frame) {
  const stream = player.stream;
  if (!stream || stream.destroyed) return;
  // Bound queued output across streams, including receivers behind a slow proxy.
  if (stream.writableLength > 64 * 1024 || queuedBytes + frame.length > 24 * 1024 * 1024) {
    stream.destroy();
    return;
  }
  queuedBytes += frame.length;
  stream.write(frame, () => { queuedBytes -= frame.length; });
}

function broadcast(room, kind, value, except) {
  const frame = Buffer.from('event: ' + kind + '\ndata: ' + JSON.stringify(value) + '\n\n');
  for (const player of room.players.values()) if (player !== except) write(player, frame);
}

function close(room) {
  rooms.delete(room.roomCode);
  broadcast(room, 'closed', {});
  for (const player of room.players.values()) {
    clearTimeout(player.disconnect);
    player.stream?.end();
  }
  room.players.clear();
}

function remove(room, player) {
  if (rooms.get(room.roomCode) !== room || !room.players.delete(player.token)) return;
  clearTimeout(player.disconnect);
  player.stream?.end();
  if (room.players.size === 0) return close(room);
  if (room.hostId === player.id) {
    const members = [...room.players.values()];
    room.hostId = (members.find(member => member.stream) ?? members[0]).id;
  }
  broadcast(room, 'presence', presence(room));
}

setInterval(() => {
  const now = Date.now();
  for (const room of rooms.values()) if (room.expiresAt <= now) close(room);
  for (const [ip, limit] of attempts) if (limit.until <= now) attempts.delete(ip);
}, 60_000).unref();
setInterval(() => {
  for (const room of rooms.values()) {
    if (room.expiresAt <= Date.now()) close(room);
    else for (const player of room.players.values()) write(player, heartbeat);
  }
}, 15_000).unref();

function addPlayer(room, body) {
  const id = randomUUID();
  const token = randomBytes(32).toString('base64url');
  const name = typeof body.name === 'string' ? body.name.trim().slice(0, 24) : '';
  const avatar = typeof body.avatar === 'string' ? body.avatar.slice(0, 8) : '';
  const player = { id, token, name, avatar, joined: false, stream: null, count: 0, bytes: 0, until: 0 };
  room.players.set(token, player);
  player.disconnect = setTimeout(() => remove(room, player), 15_000).unref();
  if (!room.hostId) room.hostId = id;
  touch(room);
  return { roomCode: room.roomCode, playerId: id, token };
}

async function readBody(req, limit) {
  if (Number(req.headers['content-length']) > limit) {
    req.resume();
    throw 413;
  }
  if (pendingBodies >= 24) throw 429;
  pendingBodies++;
  const deadline = setTimeout(() => req.destroy(), 8000).unref();
  try {
    const chunks = [];
    let size = 0;
    // Returning 413 should not destroy the socket before the response can flush.
    for await (const chunk of req.iterator({ destroyOnReturn: false })) {
      size += chunk.length;
      if (size > limit) {
        req.resume();
        throw 413;
      }
      chunks.push(chunk);
    }
    let value;
    try { value = JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { throw 400; }
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw 400;
    return { value, size };
  } finally {
    clearTimeout(deadline);
    pendingBodies--;
  }
}

export function getClientIp(req) {
  // Render's public edge overwrites this header. Direct deployments use the socket.
  const forwarded = process.env.RENDER === 'true' && req.headers['cf-connecting-ip'];
  return typeof forwarded === 'string' && isIP(forwarded) ? forwarded : req.socket.remoteAddress ?? 'unknown';
}

export async function handleLiveRooms(req, res, pathname, { json, isSameOrigin }) {
  const fail = (status, error) => json(res, status, { error });
  const match = /^\/api\/live\/rooms(?:\/([A-HJ-NP-Z2-9]{6})(?:\/(join|stream|events|leave|close))?)?$/.exec(pathname);
  if (!match) return fail(404, 'missing');
  if (!isSameOrigin(req)) return fail(403, 'forbidden');
  const [, code, action] = match;
  if (req.method !== (action === 'stream' ? 'GET' : 'POST')) return fail(405, 'method');
  const creation = !code;
  const admission = creation || action === 'join';
  let room = rooms.get(code);
  if (room?.expiresAt <= Date.now()) {
    close(room);
    room = undefined;
  }
  try {
    if (admission) {
      const ip = getClientIp(req);
      let limit = attempts.get(ip);
      if (!limit || limit.until <= Date.now()) {
        if (!limit && attempts.size >= 4096) return fail(429, 'rate');
        limit = { until: Date.now() + 60_000, create: 0, join: 0 };
        attempts.set(ip, limit);
      }
      if (creation ? ++limit.create > 30 : ++limit.join > 30) return fail(429, 'rate');
      const { value: body } = await readBody(req, 2048);
      if (body.type === 'clipboard' && (typeof body.proof !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(body.proof))) return fail(400, 'invalid');
      if (typeof body.type !== 'string' || !Object.hasOwn(ttl, body.type)) return fail(400, 'invalid');
      if (body.type === 'multiplayer-game' && (typeof body.name !== 'string' || !body.name.trim())) return fail(400, 'invalid');
      if (creation) {
        if (rooms.size >= 100) for (const candidate of rooms.values()) if (candidate.expiresAt <= Date.now()) close(candidate);
        if (rooms.size >= 100) return fail(503, 'capacity');
        let roomCode;
        do {
          roomCode = Array.from({ length: 6 }, () => alphabet[randomInt(alphabet.length)]).join('');
        } while (rooms.has(roomCode));
        room = { roomCode, type: body.type, proof: body.proof, hostId: null, players: new Map(), createdAt: Date.now(), expiresAt: 0 };
        rooms.set(roomCode, room);
      } else {
        if (!room || rooms.get(code) !== room || room.expiresAt <= Date.now() || room.type !== body.type) return fail(404, 'missing');
        if (room.type === 'clipboard' && !timingSafeEqual(Buffer.from(room.proof), Buffer.from(body.proof))) return fail(403, 'pairing');
        if (room.players.size >= 8) return fail(409, 'full');
      }
      return json(res, creation ? 201 : 200, addPlayer(room, body));
    }

    if (!room) return fail(404, 'missing');
    const player = room.players.get(req.headers.authorization?.match(/^Bearer ([\w-]{43})$/)?.[1]);
    if (!player) return fail(401, 'forbidden');
    if (action === 'stream') {
      res.writeHead(200, {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-store, no-transform',
        'X-Accel-Buffering': 'no',
      });
      res.flushHeaders();
      player.stream?.end();
      player.stream = res;
      player.joined = true;
      touch(room);
      clearTimeout(player.disconnect);
      res.on('close', () => {
        if (player.stream !== res || !room.players.has(player.token)) return;
        player.stream = null;
        player.disconnect = setTimeout(() => remove(room, player), 12_000).unref();
        broadcast(room, 'presence', presence(room));
      });
      broadcast(room, 'presence', presence(room));
      return;
    }
    if (action === 'leave') {
      remove(room, player);
      return json(res, 200, { ok: true });
    }
    if (action === 'close') {
      if (room.type !== 'clipboard') return fail(403, 'forbidden');
      close(room);
      return json(res, 200, { ok: true });
    }
    if (action !== 'events') return fail(404, 'missing');
    if (!player.stream) return fail(409, 'offline');
    if (player.until <= Date.now()) {
      player.count = player.bytes = 0;
      player.until = Date.now() + 1000;
    }
    if (++player.count > 40 || player.bytes >= 1024 * 1024) return fail(429, 'rate');
    const payload = await readBody(req, maxEvent);
    if (rooms.get(code) !== room || !player.stream || room.expiresAt <= Date.now()) return fail(404, 'missing');
    if (player.bytes + payload.size > 1024 * 1024) return fail(429, 'rate');
    player.bytes += payload.size;
    touch(room);
    broadcast(room, 'relay', { from: player.id, at: Date.now(), expiresAt: room.expiresAt, payload: payload.value }, player);
    return json(res, 200, { expiresAt: room.expiresAt });
  } catch (error) {
    if (res.destroyed) return;
    if (error === 413) return fail(413, 'size');
    if (error === 429) return fail(429, 'rate');
    if (error === 400) return fail(400, 'invalid');
    return fail(500, 'unavailable');
  }
}
