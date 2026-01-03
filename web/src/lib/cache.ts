type Entry<T> = { value: T; expiresAt: number }

const store = new Map<string, Entry<unknown>>()
import { incLabeled } from "@/lib/metrics"
const pending = new Map<string, Promise<any>>()

export function set<T>(key: string, value: T, ttlMs: number) {
  store.set(key, { value, expiresAt: Date.now() + ttlMs })
  incLabeled("cache_set_total", { prefix: key.split(":")[0] || "" })
}

export function get<T>(key: string): T | undefined {
  const e = store.get(key)
  if (!e) return undefined
  if (e.expiresAt <= Date.now()) {
    store.delete(key)
    incLabeled("cache_miss_total", { prefix: key.split(":")[0] || "" })
    return undefined
  }
  incLabeled("cache_hits_total", { prefix: key.split(":")[0] || "" })
  return e.value as T
}

export function del(key: string) {
  store.delete(key)
  incLabeled("cache_del_total", { prefix: key.split(":")[0] || "" })
}

export function invalidatePrefix(prefix: string) {
  let count = 0
  for (const k of Array.from(store.keys())) if (k.startsWith(prefix)) { store.delete(k); incLabeled("cache_del_total", { prefix }); count++ }
  incLabeled("cache_invalidate_total", { prefix })
}

export async function once<T>(key: string, ttlMs: number, fn: () => Promise<T>) {
  const cached = get<T>(key)
  if (cached !== undefined) return cached
  const p = pending.get(key)
  if (p) return p
  const promise = (async () => {
    try {
      const result = await fn()
      set(key, result, ttlMs)
      return result
    } finally {
      pending.delete(key)
    }
  })()
  pending.set(key, promise)
  return await promise
}
