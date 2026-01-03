import { NextRequest } from "next/server";
import { z } from "zod";
import { registerUser } from "@/lib/auth";
import { parseJson, jsonError, withMetrics } from "@/lib/api";
import { DefaultCache } from "@/lib/adapters";
import { NextResponse } from "next/server";
import { allow } from "@/lib/rate";
import { audit } from "@/lib/audit";
import { once } from "@/lib/cache";
import { prisma } from "@/lib/db";

const schema = z.object({ email: z.string().email(), password: z.string().min(8), name: z.string().min(2) });

async function handler(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local"
  if (!(await allow(ip, "register", 10, 10 * 60 * 1000))) return jsonError("rate_limited")
  const parsed = await parseJson(req, schema)
  if (!parsed.ok) return parsed.error
  const { email, password, name } = parsed.data
  const idem = req.headers.get("idempotency-key") || ""
  const cacheKey = idem ? `edurepo:idemp:register:${idem}` : ""
  if (idem) {
    const cached = DefaultCache.get<{ userId: number }>(cacheKey)
    if (cached) return NextResponse.json({ ok: true, userId: cached.userId }, { status: 201 })
    const rec = await (prisma as any).idempotencyRecord.findUnique({ where: { key: cacheKey } }).catch(() => null)
    if (rec && rec.expiresAt > new Date()) {
      return NextResponse.json(rec.response as any, { status: rec.statusCode })
    }
    try {
      const resp = await once(cacheKey, 10 * 60 * 1000, async () => {
        const res = await registerUser(email, password, name)
        if (!res.ok) throw new Error("conflict")
        await audit({ action: "user_registered", target: String(res.userId), meta: { email } })
        return { ok: true as const, userId: res.userId }
      })
      try {
        await (prisma as any).idempotencyRecord.upsert({
          where: { key: cacheKey },
          update: { response: resp as any, statusCode: 201, expiresAt: new Date(Date.now() + 10 * 60 * 1000) },
          create: { key: cacheKey, route: "/api/auth/register", userId: undefined, response: resp as any, statusCode: 201, expiresAt: new Date(Date.now() + 10 * 60 * 1000) },
        })
      } catch {}
      return NextResponse.json(resp, { status: 201 })
    } catch {
      return jsonError("conflict")
    }
  }
  const res = await registerUser(email, password, name)
  if (!res.ok) return jsonError("conflict")
  await audit({ action: "user_registered", target: String(res.userId), meta: { email } })
  return NextResponse.json({ ok: true, userId: res.userId }, { status: 201 })
}

export const POST = withMetrics("/api/auth/register", handler)
