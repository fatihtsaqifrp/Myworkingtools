const WINDOW_MS = 60_000;

export function createRateLimiter(maxClients = 4096) {
  const requests = new Map();
  let nextSweep = 0;

  return function isRateLimited(client, limit, now = Date.now()) {
    const cutoff = now - WINDOW_MS;
    if (now >= nextSweep) {
      for (const [key, timestamps] of requests) {
        if (timestamps.at(-1) <= cutoff) requests.delete(key);
      }
      nextSweep = now + WINDOW_MS;
    }

    const previous = requests.get(client);
    if (!previous && requests.size >= maxClients) return true;
    const recent = (previous ?? []).filter((timestamp) => timestamp > cutoff);
    if (recent.length >= limit) return true;
    recent.push(now);
    requests.set(client, recent);
    return false;
  };
}
