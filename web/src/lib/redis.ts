let redisClientPromise: Promise<any> | null = null
let redisFailures = 0
let redisCircuitOpenUntil = 0

export async function getRedis() {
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

