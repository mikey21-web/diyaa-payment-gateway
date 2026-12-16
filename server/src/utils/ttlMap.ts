export interface TtlMapOptions {
  /** Entries older than this are treated as missing. */
  ttlMs: number;
  /** Hard cap – the oldest inserted entry is evicted first. */
  maxEntries: number;
  now?: () => number;
}

/**
 * Small in-memory map with a time-to-live and a size cap.
 *
 * Used for idempotency records. It is deliberately process-local: a demo
 * deployment needs no database, and in production this would be Redis.
 */
export class TtlMap<T> {
  private readonly entries = new Map<string, { value: T; storedAt: number }>();
  private readonly ttlMs: number;
  private readonly maxEntries: number;
  private readonly now: () => number;

  constructor({ ttlMs, maxEntries, now = Date.now }: TtlMapOptions) {
    this.ttlMs = ttlMs;
    this.maxEntries = maxEntries;
    this.now = now;
  }

  get size(): number {
    return this.entries.size;
  }

  get(key: string): T | undefined {
    const entry = this.entries.get(key);
    if (!entry) return undefined;
    if (this.now() - entry.storedAt > this.ttlMs) {
      this.entries.delete(key);
      return undefined;
    }
    return entry.value;
  }

  set(key: string, value: T): void {
    const current = this.now();
    this.prune(current);

    this.entries.delete(key);
    if (this.entries.size >= this.maxEntries) {
      const oldestKey = this.entries.keys().next().value;
      if (oldestKey !== undefined) this.entries.delete(oldestKey);
    }
    this.entries.set(key, { value, storedAt: current });
  }

  delete(key: string): boolean {
    return this.entries.delete(key);
  }

  private prune(current: number): void {
    for (const [key, entry] of this.entries) {
      if (current - entry.storedAt > this.ttlMs) this.entries.delete(key);
    }
  }
}
