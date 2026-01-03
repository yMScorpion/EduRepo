type AppEnv = {
  nodeEnv: string
  appUrl: string
  databaseUrl: string
  directDatabaseUrl?: string
  redisUrl?: string
  b2KeyId?: string
  b2ApplicationKey?: string
  b2Bucket?: string
}

function read(key: string, fallback?: string) {
  const v = process.env[key]
  return v === undefined ? fallback : v
}

export function loadConfig(): AppEnv {
  return {
    nodeEnv: read("NODE_ENV", "development")!,
    appUrl: read("NEXT_PUBLIC_APP_URL", "http://localhost:3000")!,
    databaseUrl: read("DATABASE_URL", read("SUPABASE_DB_URL", ""))!,
    directDatabaseUrl: read("DIRECT_DATABASE_URL", read("SUPABASE_DB_URL")),
    redisUrl: read("REDIS_URL"),
    b2KeyId: read("B2_KEY_ID"),
    b2ApplicationKey: read("B2_APPLICATION_KEY"),
    b2Bucket: read("B2_BUCKET_NAME", read("B2_BUCKET")),
  }
}

export const cfg = loadConfig()
