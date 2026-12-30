import { randomBytes, randomUUID } from 'node:crypto';
import { AccessToken, RoomServiceClient } from 'livekit-server-sdk';
import { createRateLimiter } from './rate-limit.mjs';

const admissionLimited = createRateLimiter();
const creationLimited = createRateLimiter();
const totalCreationLimited = createRateLimiter(1);
const PREFIX = 'fwt-video-';
const MAX_ROOMS = 20;
let creating = 0;

function configuration() {
  const { LIVEKIT_URL: raw, LIVEKIT_API_KEY: key, LIVEKIT_API_SECRET: secret } = process.env;
  if (!raw || !key || !secret) return null;
  try {
    const url = new URL(raw);
    const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
    if (url.username || url.password || url.search || url.hash || (url.protocol !== 'wss:' && !(local && url.protocol === 'ws:'))) return null;
    const serviceUrl = new URL(url);
    serviceUrl.protocol = url.protocol === 'wss:' ? 'https:' : 'http:';
    return { url: url.href, key, secret, rooms: new RoomServiceClient(serviceUrl.href, key, secret, { requestTimeout: 5 }) };
  } catch { return null; }
}

export function parseVideoAdmission(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const name = typeof value.name === 'string' ? value.name.trim() : '';
  if (!name || name.length > 48 || /[\u0000-\u001f\u007f]/.test(name)) return null;
  if (value.action === 'create') return { action: 'create', name };
  if (value.action === 'join' && typeof value.room === 'string' && /^[A-Za-z0-9_-]{32}$/.test(value.room)) {
    return { action: 'join', name, room: value.room };
  }
  return null;
}

export async function handleVideoRooms(request, response, { json, isSameOrigin, getClientIp, requestJson }) {
  if (!isSameOrigin(request)) return json(response, 403, { error: 'origin' });
  const config = configuration();
  if (request.method === 'GET') return json(response, 200, { configured: Boolean(config) });
  if (request.method !== 'POST') return json(response, 405, { error: 'method' });
  if (!config) return json(response, 503, { error: 'configuration' });
  const ip = getClientIp(request);
  if (admissionLimited(ip, 24)) return json(response, 429, { error: 'rate' });
  let body;
  try { body = parseVideoAdmission(await requestJson(request, 1024)); }
  catch { return json(response, 400, { error: 'input' }); }
  if (!body) return json(response, 400, { error: 'input' });

  let room = body.room;
  try {
    if (body.action === 'create') {
      if (creating || creationLimited(ip, 3) || totalCreationLimited('all', 16)) {
        return json(response, 429, { error: 'rate' });
      }
      creating++;
      try {
        const active = await config.rooms.listRooms();
        if (active.filter(({ name }) => name.startsWith(PREFIX)).length >= MAX_ROOMS) {
          return json(response, 503, { error: 'capacity' });
        }
        room = randomBytes(24).toString('base64url');
        await config.rooms.createRoom({ name: PREFIX + room, emptyTimeout: 600, departureTimeout: 90, maxParticipants: 8 });
      } finally {
        creating--;
      }
    } else {
      const [existing] = await config.rooms.listRooms([PREFIX + room]);
      if (!existing) return json(response, 404, { error: 'missing' });
      if (existing.numParticipants >= existing.maxParticipants) return json(response, 409, { error: 'full' });
    }
    const token = new AccessToken(config.key, config.secret, { identity: randomUUID(), name: body.name, ttl: '5m' });
    token.addGrant({
      room: PREFIX + room, roomJoin: true, canPublish: true, canSubscribe: true, canPublishData: true, canUpdateOwnMetadata: true,
    });
    return json(response, 200, { room, url: config.url, token: await token.toJwt() });
  } catch {
    return json(response, 502, { error: 'provider' });
  }
}
