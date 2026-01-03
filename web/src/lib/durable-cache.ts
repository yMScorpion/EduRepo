import { incLabeled } from "@/lib/metrics"
import { getRedis } from "@/lib/redis"

type Entry<T> = { value: T; expiresAt: number }
const memory = new Map<string, Entry<any>>()

export async function set<T>(key: string, value: T, ttlMs: number) {
  const client = await getRedis()
  const expiresAt = Date.now() + ttlMs
  if (client) {
    try {
      await client.set(key, JSON.stringify({ value, expiresAt }), { PX: ttlMs })
      incLabeled("cache_set_total", { prefix: key.split(":")[0] || "" })
      return
    } catch {}
  }
  memory.set(key, { value, expiresAt })
  incLabeled("cache_set_total", { prefix: key.split(":")[0] || "" })
}

export async function get<T>(key: string): Promise<T | undefined> {
  const client = await getRedis()
  if (client) {
    try {
      const v = await client.get(key)
      if (!v) return undefined
      const parsed = JSON.parse(v) as Entry<T>
      if (parsed.expiresAt <= Date.now()) return undefined
      incLabeled("cache_hits_total", { prefix: key.split(":")[0] || "" })
      return parsed.value
    } catch {}
  }
  const e = memory.get(key)
  if (!e) return undefined
  if (e.expiresAt <= Date.now()) {
    memory.delete(key)
    incLabeled("cache_miss_total", { prefix: key.split(":")[0] || "" })
    return undefined
  }
  incLabeled("cache_hits_total", { prefix: key.split(":")[0] || "" })
  return e.value as T
}

export async function del(key: string) {
  const client = await getRedis()
  if (client) {
    try { await client.del(key) } catch {}
  }
  memory.delete(key)
  incLabeled("cache_del_total", { prefix: key.split(":")[0] || "" })
}

