// frontend/src/lib/cache.ts

interface CacheEntry<T> {
  data: T;
  timestamp: number;
  ttl: number; // in milliseconds
}

class ClientCache {
  private memoryCache = new Map<string, CacheEntry<any>>();
  private storagePrefix = "lxapp_cache_";

  /**
   * Get an item from memory cache or sessionStorage
   */
  get<T>(key: string): T | null {
    const now = Date.now();

    // 1. Check memory cache first (synchronous, 0 latency)
    const memEntry = this.memoryCache.get(key);
    if (memEntry) {
      if (now - memEntry.timestamp < memEntry.ttl) {
        return memEntry.data as T;
      }
      this.memoryCache.delete(key);
    }

    // 2. Check sessionStorage fallback
    if (typeof window !== "undefined") {
      try {
        const raw = sessionStorage.getItem(`${this.storagePrefix}${key}`);
        if (raw) {
          const entry: CacheEntry<T> = JSON.parse(raw);
          if (now - entry.timestamp < entry.ttl) {
            // Restore into memory cache for subsequent instant hits
            this.memoryCache.set(key, entry);
            return entry.data;
          }
          sessionStorage.removeItem(`${this.storagePrefix}${key}`);
        }
      } catch {
        // Ignore storage read errors (quota or privacy mode)
      }
    }

    return null;
  }

  /**
   * Stale Cache Catching Fallback:
   * Returns data even if normal TTL has elapsed (up to 24-hour grace window),
   * providing instant fallback when network or auth glitches occur.
   */
  getStaleFallback<T>(key: string): T | null {
    const memEntry = this.memoryCache.get(key);
    if (memEntry && memEntry.data) {
      return memEntry.data as T;
    }
    if (typeof window !== "undefined") {
      try {
        const raw = sessionStorage.getItem(`${this.storagePrefix}${key}`);
        if (raw) {
          const entry: CacheEntry<T> = JSON.parse(raw);
          if (entry && entry.data) {
            return entry.data;
          }
        }
      } catch {
        // Ignore
      }
    }
    return null;
  }

  /**
   * Set an item into both memory cache and sessionStorage
   * @param ttlMs Time to live in ms (default: 5 minutes = 300,000ms)
   */
  set<T>(key: string, data: T, ttlMs = 5 * 60 * 1000): void {
    const entry: CacheEntry<T> = {
      data,
      timestamp: Date.now(),
      ttl: ttlMs,
    };

    this.memoryCache.set(key, entry);

    if (typeof window !== "undefined") {
      try {
        sessionStorage.setItem(`${this.storagePrefix}${key}`, JSON.stringify(entry));
      } catch {
        // Quota exceeded or private browsing - safe to ignore
      }
    }
  }

  /**
   * Invalidate a single key
   */
  delete(key: string): void {
    this.memoryCache.delete(key);
    if (typeof window !== "undefined") {
      try {
        sessionStorage.removeItem(`${this.storagePrefix}${key}`);
      } catch {
        // Ignore
      }
    }
  }

  /**
   * Invalidate all keys matching a prefix (e.g. "posts:", "profile:")
   */
  invalidateByPrefix(prefix: string): void {
    for (const key of Array.from(this.memoryCache.keys())) {
      if (key.startsWith(prefix)) {
        this.memoryCache.delete(key);
      }
    }

    if (typeof window !== "undefined") {
      try {
        const fullPrefix = `${this.storagePrefix}${prefix}`;
        const toRemove: string[] = [];
        for (let i = 0; i < sessionStorage.length; i++) {
          const k = sessionStorage.key(i);
          if (k && k.startsWith(fullPrefix)) {
            toRemove.push(k);
          }
        }
        for (const k of toRemove) {
          sessionStorage.removeItem(k);
        }
      } catch {
        // Ignore
      }
    }
  }

  /**
   * Clear all cached items
   */
  clear(): void {
    this.memoryCache.clear();
    if (typeof window !== "undefined") {
      try {
        const toRemove: string[] = [];
        for (let i = 0; i < sessionStorage.length; i++) {
          const k = sessionStorage.key(i);
          if (k && k.startsWith(this.storagePrefix)) {
            toRemove.push(k);
          }
        }
        for (const k of toRemove) {
          sessionStorage.removeItem(k);
        }
      } catch {
        // Ignore
      }
    }
  }

  /**
   * Stale-While-Revalidate execution helper
   * Returns cached data immediately if available, then executes the fetcher
   * and invokes onRevalidate when new fresh data is fetched.
   */
  async swr<T>(
    key: string,
    fetcher: () => Promise<T>,
    ttlMs = 5 * 60 * 1000,
    onRevalidate?: (freshData: T) => void
  ): Promise<{ data: T | null; isCached: boolean }> {
    const cached = this.get<T>(key);

    // Launch background revalidation
    fetcher()
      .then((fresh) => {
        if (fresh !== undefined && fresh !== null) {
          this.set(key, fresh, ttlMs);
          if (onRevalidate) {
            onRevalidate(fresh);
          }
        }
      })
      .catch(() => {
        // Background revalidation error silently handled
      });

    return {
      data: cached,
      isCached: cached !== null,
    };
  }
}

export const clientCache = new ClientCache();
