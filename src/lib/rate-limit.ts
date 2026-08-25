// Sliding-window in-memory limiter. Same interface can be backed by Redis in prod.
type Bucket = number[];
const store = new Map<string, Bucket>();

export interface RateLimitResult {
  ok: boolean;
  remaining: number;
  retryAfterSec: number;
}

export function rateLimit(key: string, limit: number, windowMs: number): RateLimitResult {
  const now = Date.now();
  const bucket = (store.get(key) ?? []).filter((t) => now - t < windowMs);
  if (bucket.length >= limit) {
    const retryAfterSec = Math.ceil((bucket[0] + windowMs - now) / 1000);
    store.set(key, bucket);
    return { ok: false, remaining: 0, retryAfterSec };
  }
  bucket.push(now);
  store.set(key, bucket);
  return { ok: true, remaining: limit - bucket.length, retryAfterSec: 0 };
}

// Periodic cleanup so the map doesn't grow unbounded.
if (typeof setInterval !== "undefined") {
  const t = setInterval(() => {
    const now = Date.now();
    for (const [k, b] of store) {
      const kept = b.filter((x) => now - x < 60 * 60 * 1000);
      if (kept.length === 0) store.delete(k);
      else store.set(k, kept);
    }
  }, 5 * 60 * 1000);
  // Don't keep the process alive just for this timer.
  (t as unknown as { unref?: () => void }).unref?.();
}

export const LIMITS = {
  // AUTH_RATE_LIMIT lets test environments raise the per-IP cap.
  auth: { limit: Number(process.env.AUTH_RATE_LIMIT) || 10, windowMs: 15 * 60 * 1000 },
  api: { limit: 300, windowMs: 60 * 1000 },
  ai: { limit: 20, windowMs: 60 * 1000 },
} as const;
