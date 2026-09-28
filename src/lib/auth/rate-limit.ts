export function createRateLimiter(opts: { max: number; windowMs: number; now?: () => number }) {
  const now = opts.now ?? (() => Date.now());
  const hits = new Map<string, number[]>();

  /** Drops keys whose attempts have all expired so the map cannot grow without bound. */
  function prune(t: number) {
    for (const [key, times] of hits) {
      if (times.every((x) => t - x >= opts.windowMs)) hits.delete(key);
    }
  }

  return {
    /** Records an attempt. Returns false when the key is over the limit. */
    attempt(key: string): boolean {
      const t = now();
      if (hits.size > 0 && (hits.size >= 1000 || !hits.has(key))) prune(t);
      const recent = (hits.get(key) ?? []).filter((x) => t - x < opts.windowMs);
      if (recent.length >= opts.max) {
        hits.set(key, recent);
        return false;
      }
      recent.push(t);
      hits.set(key, recent);
      return true;
    },
    reset(key: string): void {
      hits.delete(key);
    },
    size(): number {
      return hits.size;
    },
  };
}
