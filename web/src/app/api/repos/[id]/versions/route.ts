import { NextRequest, NextResponse } from "next/server";
import { withMetrics } from "@/lib/api";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { COOKIE_NAME, validateCsrf } from "@/lib/session";
import { DefaultCache } from "@/lib/adapters";
import { invalidatePrefix, once } from "@/lib/cache";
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

const schema = z.object({ tag: z.string().min(1), label: z.string().optional(), notes: z.string().optional() });

async function postHandler(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id: raw } = await params;
  const userId = await getUserIdFromCookie(req);
  if (!userId) return unauthorized();
  const repositoryId = Number(raw);
  const repo = await prisma.repository.findUnique({ where: { id: repositoryId } });
  if (!repo) return NextResponse.json({ ok: false, error: "not_found" }, { status: 404 });
  const isOwner = repo.ownerId === userId;
  const isMaintainerOrContributor = !!(await prisma.collaborator.findFirst({ where: { repositoryId, userId, role: { in: ["maintainer", "contributor"] } } }));
  if (!isOwner && !isMaintainerOrContributor) return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
  const okCsrf = await validateCsrf(req as any)
  if (!okCsrf) return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 })
  const body = await req.json();
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ ok: false, error: "invalid_input" }, { status: 400 });
  const d = parsed.data
  const s = (x?: string) => (x ? x.replace(/[<>]/g, "").trim() : x)
  const { tag, label, notes } = { tag: s(d.tag)!, label: s(d.label), notes: s(d.notes) }
  const idem = req.headers.get("idempotency-key") || ""
  const idemKey = idem ? `edurepo:idemp:version:${repositoryId}:${idem}` : ""
  if (idem) {
    const cached = DefaultCache.get<{ ok: true; version: any }>(idemKey)
    if (cached) return NextResponse.json(cached, { status: 201 })
    const rec = await (prisma as any).idempotencyRecord.findUnique({ where: { key: idemKey } })
    if (rec && rec.expiresAt > new Date()) {
      return NextResponse.json(rec.response as any, { status: rec.statusCode })
    }
  }
  if (idem) {
    const resp = await once(idemKey, 10 * 60 * 1000, async () => {
      const version = await prisma.version.create({ data: { repositoryId, tag, label, notes, createdBy: userId } })
      invalidatePrefix(`edurepo:search:`)
      await audit({ actorId: userId, action: "version_created", target: String(version.id), meta: { repositoryId } })
      return { ok: true as const, version }
    })
    try {
      await (prisma as any).idempotencyRecord.upsert({
        where: { key: idemKey },
        update: { response: resp as any, statusCode: 201, expiresAt: new Date(Date.now() + 10 * 60 * 1000) },
        create: { key: idemKey, route: "/api/repos/[id]/versions", userId, response: resp as any, statusCode: 201, expiresAt: new Date(Date.now() + 10 * 60 * 1000) },
      })
    } catch {}
    return NextResponse.json(resp, { status: 201 })
  }
  const version = await prisma.version.create({ data: { repositoryId, tag, label, notes, createdBy: userId } })
  invalidatePrefix(`edurepo:search:`)
  await audit({ actorId: userId, action: "version_created", target: String(version.id), meta: { repositoryId } })
  const resp = { ok: true as const, version }
  return NextResponse.json(resp, { status: 201 })
}

async function getHandler(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id: raw } = await params;
  const repositoryId = Number(raw);
  const repo = await prisma.repository.findUnique({ where: { id: repositoryId } });
  if (!repo) return NextResponse.json({ ok: false, error: "not_found" }, { status: 404 });
  if (repo.visibility === "PRIVATE") return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
  const url = new URL(req.url)
  const cursor = url.searchParams.get("cursor")
  const pageSize = Math.min(Number(url.searchParams.get("pageSize") || 10), 50)
  const args: any = { where: { repositoryId }, orderBy: { createdAt: "desc" }, take: pageSize }
  if (cursor) args.cursor = { id: Number(cursor) }; args.skip = cursor ? 1 : undefined
  const versions = await prisma.version.findMany(args)
  const nextCursor = versions.length === pageSize ? String(versions[versions.length - 1].id) : null
  return NextResponse.json({ ok: true, versions, nextCursor });
}

export const POST = withMetrics("/api/repos/[id]/versions", postHandler)
export const GET = withMetrics("/api/repos/[id]/versions", getHandler)
