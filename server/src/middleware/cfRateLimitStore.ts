import { AsyncLocalStorage } from 'node:async_hooks';
import type { Store, Options, ClientRateLimitInfo } from 'express-rate-limit';

export interface KvNamespaceLike {
  get(key: string): Promise<string | null>;
  put(
    key: string,
    value: string,
    options?: { expirationTtl?: number }
  ): Promise<void>;
  delete(key: string): Promise<void>;
}

const kvStorage = new AsyncLocalStorage<KvNamespaceLike | undefined>();

export function runWithRateLimitKv<T>(
  kv: KvNamespaceLike | undefined,
  fn: () => Promise<T>
): Promise<T> {
  return kvStorage.run(kv, fn);
}

interface MemoryEntry {
  hits: number;
  resetAtMs: number;
}

/**
 * Distributed-capable express-rate-limit Store:
 * - Uses Cloudflare Workers KV (free tier) when `RATE_LIMIT_KV` is bound.
 * - Falls back to in-memory Map for local dev, Railway, and Vitest.
 */
export class HybridRateLimitStore implements Store {
  private windowMs = 60_000;
  public readonly prefix: string;
  private memory = new Map<string, MemoryEntry>();

  constructor(prefix = 'rl') {
    this.prefix = prefix;
  }

  init(options: Options): void {
    this.windowMs = options.windowMs;
  }

  private fullKey(key: string): string {
    return `${this.prefix}:${key}`;
  }

  async increment(key: string): Promise<ClientRateLimitInfo> {
    const kv = kvStorage.getStore();
    const now = Date.now();
    const full = this.fullKey(key);

    if (kv) {
      const raw = await kv.get(full);
      let entry: MemoryEntry | null = null;
      if (raw) {
        try {
          entry = JSON.parse(raw) as MemoryEntry;
        } catch {
          entry = null;
        }
      }
      if (!entry || entry.resetAtMs <= now) {
        entry = { hits: 1, resetAtMs: now + this.windowMs };
      } else {
        entry = { hits: entry.hits + 1, resetAtMs: entry.resetAtMs };
      }
      const ttlSeconds = Math.max(60, Math.ceil((entry.resetAtMs - now) / 1000));
      await kv.put(full, JSON.stringify(entry), { expirationTtl: ttlSeconds });
      return {
        totalHits: entry.hits,
        resetTime: new Date(entry.resetAtMs),
      };
    }

    const existing = this.memory.get(full);
    if (!existing || existing.resetAtMs <= now) {
      const next: MemoryEntry = { hits: 1, resetAtMs: now + this.windowMs };
      this.memory.set(full, next);
      return { totalHits: 1, resetTime: new Date(next.resetAtMs) };
    }
    existing.hits += 1;
    return { totalHits: existing.hits, resetTime: new Date(existing.resetAtMs) };
  }

  async decrement(key: string): Promise<void> {
    const kv = kvStorage.getStore();
    const full = this.fullKey(key);
    if (kv) {
      const raw = await kv.get(full);
      if (!raw) return;
      try {
        const entry = JSON.parse(raw) as MemoryEntry;
        if (entry.hits > 0 && entry.resetAtMs > Date.now()) {
          entry.hits -= 1;
          const ttlSeconds = Math.max(60, Math.ceil((entry.resetAtMs - Date.now()) / 1000));
          await kv.put(full, JSON.stringify(entry), { expirationTtl: ttlSeconds });
        }
      } catch {
        // ignore
      }
      return;
    }

    const existing = this.memory.get(full);
    if (existing && existing.hits > 0) {
      existing.hits -= 1;
    }
  }

  async resetKey(key: string): Promise<void> {
    const kv = kvStorage.getStore();
    const full = this.fullKey(key);
    if (kv) {
      await kv.delete(full);
      return;
    }
    this.memory.delete(full);
  }
}
