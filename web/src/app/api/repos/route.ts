import { NextRequest, NextResponse } from "next/server";
import { parseJson, withMetrics, jsonError } from "@/lib/api";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { COOKIE_NAME } from "@/lib/session";
import { validateCsrf } from "@/lib/session";
import { DefaultCache } from "@/lib/adapters";
import { once } from "@/lib/cache";
import { audit } from "@/lib/audit";

function unauthorized() {
  return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
}

async function getUserIdFromCookie(req: NextRequest) {
  const token = req.cookies.get(COOKIE_NAME)?.value;
  if (!token) return null;
  const session = await prisma.session.findUnique({ where: { token } });
  return session?.userId ?? null;
}

const createSchema = z.object({
  title: z.string().min(2),
  abstract: z.string().optional(),
  keywords: z.array(z.string()).optional(),
  institution: z.string().optional(),
  docType: z.string().optional(),
  year: z.number().int().optional(),
  visibility: z.enum(["public", "private"]).default("public"),
});

async function postHandler(req: NextRequest) {
  const userId = await getUserIdFromCookie(req);
  if (!userId) return unauthorized();
  const okCsrf = await validateCsrf(req as any)
  if (!okCsrf) return jsonError("forbidden")
  const idem = req.headers.get("idempotency-key") || ""
  const idemKey = idem ? `edurepo:idemp:repo:${idem}` : ""
  if (idem) {
    const cached = DefaultCache.get<{ ok: true; repository: any }>(idemKey)
    if (cached) return NextResponse.json(cached, { status: 201 })
    const rec = await (prisma as any).idempotencyRecord.findUnique({ where: { key: idemKey } })
    if (rec && rec.expiresAt > new Date()) {
      return NextResponse.json(rec.response as any, { status: rec.statusCode })
    }
  }
  const parsed = await parseJson(req, createSchema)
  if (!parsed.ok) return parsed.error
  const raw = parsed.data
  const s = (x?: string) => (x ? x.replace(/[<>]/g, "").trim() : x)
  const d = {
    title: s(raw.title)!,
    abstract: s(raw.abstract),
    keywords: (raw.keywords?.map(s).filter(Boolean) as string[]) ?? [],
    institution: s(raw.institution),
    docType: s(raw.docType),
    year: raw.year,
    visibility: raw.visibility,
  }
  if (idem) {
    const resp = await once(idemKey, 10 * 60 * 1000, async () => {
      const repo = await prisma.repository.create({
        data: {
          ownerId: userId,
          title: d.title,
          abstract: d.abstract,
          keywords: d.keywords,
          institution: d.institution,
          docType: d.docType,
          year: d.year,
          visibility: d.visibility === "public" ? "PUBLIC" : "PRIVATE",
        },
      })
      await audit({ actorId: userId, action: "repository_created", target: String(repo.id) })
      return { ok: true as const, repository: repo }
    })
    try {
      await (prisma as any).idempotencyRecord.upsert({
        where: { key: idemKey },
        update: { response: resp as any, statusCode: 201, expiresAt: new Date(Date.now() + 10 * 60 * 1000) },
        create: { key: idemKey, route: "/api/repos", userId, response: resp as any, statusCode: 201, expiresAt: new Date(Date.now() + 10 * 60 * 1000) },
      })
    } catch {}
    return NextResponse.json(resp, { status: 201 })
  }
  const repo = await prisma.repository.create({
    data: {
      ownerId: userId,
      title: d.title,
      abstract: d.abstract,
      keywords: d.keywords,
      institution: d.institution,
      docType: d.docType,
      year: d.year,
      visibility: d.visibility === "public" ? "PUBLIC" : "PRIVATE",
    },
  })
  await audit({ actorId: userId, action: "repository_created", target: String(repo.id) })
  const resp = { ok: true as const, repository: repo }
  return NextResponse.json(resp, { status: 201 })
}

export const POST = withMetrics("/api/repos", postHandler)
