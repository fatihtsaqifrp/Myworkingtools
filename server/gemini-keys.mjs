const LANES = Object.freeze({
  receipt: 'GEMINI_API_KEY',
  research: 'GEMINI_RESEARCH_API_KEY',
  similarity: 'GEMINI_SIMILARITY_API_KEY',
  tools: 'GEMINI_TOOLS_API_KEY',
  media: 'GEMINI_MEDIA_API_KEY',
  fallback: 'GEMINI_FALLBACK_API_KEY',
});
const DEFAULT_MODELS = Object.freeze({
  receipt: 'gemini-3.5-flash',
  research: 'gemini-3.5-flash-lite',
  similarity: 'gemini-3.8-flash',
  tools: 'gemini-3.8-flash',
  media: 'gemini-3.8-flash',
  fallback: 'gemini-3.8-flash',
});
const MAX_COOLDOWN_MS = 10 * 60_000;
const MAX_ACTIVE_PER_LANE = 2;
const MAX_QUEUED_PER_LANE = 8;
const cooldowns = new Map();
const laneActivity = new Map();

export function getGeminiModel(lane) {
  const laneName = lane.toUpperCase();
  return process.env[`GEMINI_MODEL_${laneName}`]?.trim() || process.env.GEMINI_MODEL?.trim() || DEFAULT_MODELS[lane];
}

function laneStatus(lane, now) {
  if (!process.env[LANES[lane]]) return 'not_configured';
  const cooldown = cooldowns.get(lane);
  return cooldown?.until > now ? 'cooldown' : 'active';
}

export function getGeminiHealth() {
  const now = Date.now();
  const lanes = Object.fromEntries(Object.keys(LANES).map((lane) => [lane, laneStatus(lane, now)]));
  const primaryLanes = Object.keys(LANES).filter((lane) => lane !== 'fallback');
  return {
    ai: primaryLanes.every((lane) => lanes[lane] === 'active') && lanes.fallback === 'active' ? 'ok' : 'degraded',
    lanes,
  };
}

function retryable(status, message = '') {
  return status === 429 || status === 503 || (status === 403 && /quota|rate.?limit|resource.?exhausted/i.test(message));
}

function retryAfter(lane, now = Date.now()) {
  return Math.max(1, Math.ceil(((cooldowns.get(lane)?.until ?? now + 60_000) - now) / 1000));
}

function cooldown(lane) {
  const previous = cooldowns.get(lane);
  const failures = Math.min(5, (previous?.failures ?? 0) + 1);
  const duration = Math.min(MAX_COOLDOWN_MS, 60_000 * (2 ** (failures - 1)));
  cooldowns.set(lane, { failures, until: Date.now() + duration });
}

async function acquireLane(lane) {
  const state = laneActivity.get(lane) ?? { active: 0, queue: [] };
  laneActivity.set(lane, state);
  if (state.active < MAX_ACTIVE_PER_LANE) {
    state.active += 1;
    return () => releaseLane(state);
  }
  if (state.queue.length >= MAX_QUEUED_PER_LANE) {
    throw Object.assign(new Error('Layanan AI sedang ramai. Coba lagi sebentar.'), { status: 429, retryAfter: 5 });
  }
  await new Promise((resolve) => state.queue.push(resolve));
  return () => releaseLane(state);
}

function releaseLane(state) {
  const next = state.queue.shift();
  if (next) next();
  else state.active = Math.max(0, state.active - 1);
}

function errorResult(error) {
  const status = Number.isInteger(error?.status) ? error.status : 502;
  return { status, body: { error: status === 429 || status === 503
    ? 'Kuota Gemini sedang penuh atau layanan sedang sibuk. Coba lagi sebentar.'
    : `Gemini tidak dapat memproses permintaan (HTTP ${status}). Periksa konfigurasi key dan coba lagi.` } };
}

async function invoke(lane, operation) {
  const now = Date.now();
  const configuredKey = process.env[LANES[lane]];
  if (!configuredKey) return { kind: 'unavailable', status: 503 };
  const state = cooldowns.get(lane);
  if (state?.until > now) return { kind: 'cooldown', status: 429, retryAfter: retryAfter(lane, now) };
  const release = await acquireLane(lane);
  try {
    const result = await operation(configuredKey, getGeminiModel(lane));
    const status = Number(result?.status ?? 200);
    if (status >= 200 && status < 300) {
      cooldowns.delete(lane);
      return { kind: 'success', result };
    }
    const message = String(result?.body?.error ?? '');
    if (retryable(status, message)) {
      cooldown(lane);
      return { kind: 'retryable', status, message };
    }
    return { kind: 'failure', result };
  } catch (error) {
    if (error?.name === 'AbortError') throw error;
    const status = Number.isInteger(error?.status) ? error.status : 502;
    if (retryable(status, error?.message)) {
      cooldown(lane);
      return { kind: 'retryable', status, message: error.message };
    }
    return { kind: 'failure', result: errorResult(error) };
  } finally {
    release();
  }
}

export async function runGeminiLane(lane, operation) {
  if (!Object.hasOwn(LANES, lane) || lane === 'fallback') throw new Error('Gemini lane tidak valid.');
  const primary = await invoke(lane, operation);
  if (primary.kind === 'success') return primary.result;
  if (primary.kind === 'failure') return primary.result;

  const fallback = await invoke('fallback', operation);
  if (fallback.kind === 'success') return fallback.result;
  if (fallback.kind === 'failure') return fallback.result;

  const retry = Math.max(primary.retryAfter ?? 0, fallback.retryAfter ?? 0, 60);
  if (primary.kind === 'unavailable' && fallback.kind === 'unavailable') {
    return { status: 503, body: { error: `Fitur AI ini belum aktif. Admin perlu mengatur ${LANES[lane]} atau GEMINI_FALLBACK_API_KEY di server.` } };
  }
  return { status: 429, body: { error: 'Kuota Gemini untuk fitur ini sedang penuh. Silakan coba lagi nanti.', retryAfter: retry } };
}

export function resetGeminiLaneState() {
  cooldowns.clear();
  laneActivity.clear();
}

export const GEMINI_LANES = LANES;
