import { NextRequest, NextResponse } from "next/server";
import { withMetrics } from "@/lib/api";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { COOKIE_NAME, validateCsrf } from "@/lib/session";
import { logger } from "@/lib/logger";
import { audit } from "@/lib/audit";
import { DefaultCache } from "@/lib/adapters";

function unauthorized() {
  return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
}

async function getUserIdFromCookie(req: NextRequest) {
  const token = req.cookies.get(COOKIE_NAME)?.value;
  if (!token) return null;
  const session = await prisma.session.findUnique({ where: { token } });
  return session?.userId ?? null;
}

async function getHandler(req: NextRequest) {
  const userId = await getUserIdFromCookie(req);
  if (!userId) return unauthorized();
  const cacheKey = `edurepo:profile:${userId}`
  const cached = DefaultCache.get<{ ok: true; profile: any }>(cacheKey)
  if (cached) return NextResponse.json(cached)
  const profile = await prisma.profile.findUnique({ where: { userId } });
  const resp = { ok: true as const, profile }
  DefaultCache.set(cacheKey, resp, 30 * 1000)
  return NextResponse.json(resp);
}

const patchSchema = z.object({
  name: z.string().min(2).optional(),
  institution: z.string().optional(),
  bio: z.string().optional(),
  interests: z.array(z.string()).optional(),
  avatarUrl: z.string().url().optional(),
});

async function patchHandler(req: NextRequest) {
  const userId = await getUserIdFromCookie(req);
  if (!userId) return unauthorized();
  const okCsrf = await validateCsrf(req)
  if (!okCsrf) return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 })
  const body = await req.json();
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ ok: false, error: "invalid_input" }, { status: 400 });
  const s = (x?: string) => (x ? x.replace(/[<>]/g, "") : x)
  const d = parsed.data
  const data = {
    name: s(d.name),
    institution: s(d.institution),
    bio: s(d.bio),
    interests: d.interests,
    avatarUrl: s(d.avatarUrl),
  }
  const updated = await prisma.profile.update({ where: { userId }, data });
  logger.info("profile_updated", { userId })
  DefaultCache.del(`edurepo:profile:${userId}`)
  await audit({ actorId: userId, action: "profile_updated", target: String(userId) })
  return NextResponse.json({ ok: true, profile: updated });
}

export const GET = withMetrics("/api/profile", getHandler)
export const PATCH = withMetrics("/api/profile", patchHandler)
