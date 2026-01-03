import { PrismaClient } from "@prisma/client";
import fs from "fs";
import path from "path";
import { logger } from "@/lib/logger";
import { incLabeled, observeDb } from "@/lib/metrics";
import { initOtel } from "@/lib/otel";

function readEnvDatabaseUrl() {
  try {
    const p = path.resolve(process.cwd(), ".env");
    const raw = fs.readFileSync(p, "utf8");
    const m1 = raw.match(/^DATABASE_URL=(.+)$/m);
    if (m1 && m1[1]) return m1[1].trim();
    const m2 = raw.match(/^SUPABASE_DB_URL=(.+)$/m);
    if (m2 && m2[1]) return m2[1].trim();
  } catch {}
  return process.env.DATABASE_URL || process.env.SUPABASE_DB_URL;
}

const dbUrl = readEnvDatabaseUrl();

export const prisma = new PrismaClient({ datasources: { db: { url: String(dbUrl) } } });

async function connectWithRetry(maxRetries = 3) {
  for (let i = 0; i <= maxRetries; i++) {
    try {
      await prisma.$connect()
      return
    } catch (e) {
      logger.warn("prisma_connect_failed", { attempt: i + 1 })
      if (i === maxRetries) throw e
      await new Promise(r => setTimeout(r, 500 * (i + 1)))
    }
  }
}

void connectWithRetry()
initOtel()

prisma.$use(async (params, next) => {
  const start = Date.now()
  const result = await next(params)
  const model = params.model || "unknown"
  const action = params.action
  const q = `${model}.${action}`
  observeDb(q, Date.now() - start)
  incLabeled("db_queries_total", { query: q })
  return result
})

async function cleanupExpired() {
  try {
    await prisma.session.deleteMany({ where: { expiresAt: { lt: new Date() } } })
    await prisma.passwordResetToken.deleteMany({ where: { expiresAt: { lt: new Date() }, consumedAt: { not: null } } })
  } catch {}
}

void cleanupExpired()
