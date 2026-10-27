type Bucket = { count: number; resetAt: number };

const buckets = new Map<string, Bucket>();

/**
 * The limiter is per-instance best-effort, so the map only needs to hold the
 * recent window. The cap keeps a spray of unique keys (IPs, user agents, or
 * spoofed forwarded addresses) from growing memory without bound.
 */
const MAX_BUCKETS = 2_000;

/** Full sweeps are cheap but not free; at most one per minute under pressure. */
const SWEEP_INTERVAL_MS = 60_000;

let nextSweepAt = 0;

/** Drop expired buckets. Map iteration order is insertion order. */
function pruneExpired(now: number): void {
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) buckets.delete(key);
  }
  nextSweepAt = now + SWEEP_INTERVAL_MS;
}

/**
 * If every bucket is still active, drop the oldest entries. This can reset a
 * live limit during an extreme spray, which is preferable to unbounded memory
 * growth; the database-backed checks still cover the sensitive paths.
 */
function evictOldest(overflow: number): void {
  let remaining = overflow;
  for (const key of buckets.keys()) {
    if (remaining <= 0) break;
    buckets.delete(key);
    remaining -= 1;
  }
}

/**
 * Per-instance fixed-window limiter. On Vercel this is best-effort, not a
 * security boundary; database-backed checks (login lockout, resend cooldown)
 * cover the sensitive paths.
 */
export function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number,
  now: number = Date.now(),
): { allowed: boolean; retryAfterSeconds: number } {
  const existing = buckets.get(key);

  if (!existing || existing.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });

    if (buckets.size > MAX_BUCKETS) {
      if (now >= nextSweepAt) pruneExpired(now);
      if (buckets.size > MAX_BUCKETS) {
        evictOldest(buckets.size - MAX_BUCKETS);
      }
    }

    return { allowed: true, retryAfterSeconds: 0 };
  }

  if (existing.count >= limit) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
    };
  }

  existing.count += 1;
  return { allowed: true, retryAfterSeconds: 0 };
}

/** Test/diagnostic hook; not used by request handling. */
export function rateLimitBucketCount(): number {
  return buckets.size;
}

export function resetRateLimits(): void {
  buckets.clear();
  nextSweepAt = 0;
}
