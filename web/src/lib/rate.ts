import { incLabeled } from "@/lib/metrics"

type Entry = { count: number; resetAt: number }
const store = new Map<string, Entry>()

let redisClientPromise: Promise<any> | null = null
let redisFailures = 0
let redisCircuitOpenUntil = 0
async function getRedis() {
  const url = process.env.REDIS_URL
  if (!url) return null
  const now = Date.now()
  if (redisCircuitOpenUntil > now) return null
  if (!redisClientPromise) {
    redisClientPromise = (async () => {
      try {
        const mod = await import("redis")
        const client = mod.createClient({ url })
        client.on("error", () => {})
        await client.connect()
        redisFailures = 0
        return client
      } catch {
        redisFailures++
        if (redisFailures >= 3) redisCircuitOpenUntil = Date.now() + 5000
        return null
      }
    })()
  }
  return redisClientPromise
}

export async function allow(ip: string, key: string, limit: number, windowMs: number) {
  const client = await getRedis()
  const id = `edurepo:ratelimit:${ip}:${key}`
  const envLimit = process.env[`RATE_LIMIT_${key.toUpperCase()}`]
  const max = envLimit ? Number(envLimit) || limit : limit
  const envWindow = process.env[`RATE_WINDOW_${key.toUpperCase()}_MS`]
  const effWindowMs = envWindow ? Number(envWindow) || windowMs : windowMs
  if (client) {
    const ttlSec = Math.max(1, Math.ceil(effWindowMs / 1000))
    const to = (p: Promise<any>, ms: number) => Promise.race([p, new Promise((_,rej)=>setTimeout(()=>rej(new Error('timeout')),ms))])
    let curStr = ""
    try { curStr = await to(client.get(id), 500) } catch { curStr = ""; redisFailures++; }
    if (!curStr) {
      try { await to(client.set(id, "1", { EX: ttlSec, NX: true }), 500) } catch { redisFailures++ }
      incLabeled("rate_limit_allow_total", { key })
      return true
    }
    const cur = Number(curStr) || 0
    if (cur < max) {
      try { await to(client.incr(id), 500) } catch { redisFailures++ }
      incLabeled("rate_limit_allow_total", { key })
      return true
    }
    incLabeled("rate_limit_block_total", { key })
    return false
  }
  const now = Date.now()
  const ex = store.get(id)
  if (!ex || ex.resetAt <= now) {
    store.set(id, { count: 1, resetAt: now + effWindowMs })
    incLabeled("rate_limit_allow_total", { key })
    return true
  }
  if (ex.count < max) {
    ex.count += 1
    incLabeled("rate_limit_allow_total", { key })
    return true
  }
  incLabeled("rate_limit_block_total", { key })
  return false
}

export async function allowActor(ip: string, userId: number | null, routeOrAction: string, limit: number, windowMs: number) {
  const client = await getRedis()
  const actor = userId ? `u${userId}` : `ip${ip}`
  const id = `edurepo:ratelimit:${actor}:${routeOrAction}`
  const envLimit = process.env[`RATE_LIMIT_${routeOrAction.toUpperCase()}`]
  const max = envLimit ? Number(envLimit) || limit : limit
  const envWindow = process.env[`RATE_WINDOW_${routeOrAction.toUpperCase()}_MS`]
  const effWindowMs = envWindow ? Number(envWindow) || windowMs : windowMs
  if (client) {
    const ttlSec = Math.max(1, Math.ceil(effWindowMs / 1000))
    const to = (p: Promise<any>, ms: number) => Promise.race([p, new Promise((_,rej)=>setTimeout(()=>rej(new Error('timeout')),ms))])
    let curStr = ""
    try { curStr = await to(client.get(id), 500) } catch { curStr = ""; redisFailures++; }
    if (!curStr) {
      try { await to(client.set(id, "1", { EX: ttlSec, NX: true }), 500) } catch { redisFailures++ }
      incLabeled("rate_limit_allow_total", { key: routeOrAction })
      return true
    }
    const cur = Number(curStr) || 0
    if (cur < max) {
      try { await to(client.incr(id), 500) } catch { redisFailures++ }
      incLabeled("rate_limit_allow_total", { key: routeOrAction })
      return true
    }
    incLabeled("rate_limit_block_total", { key: routeOrAction })
    return false
  }
  const now = Date.now()
  const ex = store.get(id)
  if (!ex || ex.resetAt <= now) {
    store.set(id, { count: 1, resetAt: now + effWindowMs })
    incLabeled("rate_limit_allow_total", { key: routeOrAction })
    return true
  }
  if (ex.count < max) {
    ex.count += 1
    incLabeled("rate_limit_allow_total", { key: routeOrAction })
    return true
  }
  incLabeled("rate_limit_block_total", { key: routeOrAction })
  return false
}
