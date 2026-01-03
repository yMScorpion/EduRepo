import { NextRequest, NextResponse } from "next/server";
import { withMetrics } from "@/lib/api";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { COOKIE_NAME, validateCsrf } from "@/lib/session";
import { logger } from "@/lib/logger";
import { invalidatePrefix } from "@/lib/cache";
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

async function getHandler(_: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id: raw } = await params;
  const id = Number(raw);
  const repo = await prisma.repository.findUnique({ where: { id } });
  if (!repo) return NextResponse.json({ ok: false, error: "not_found" }, { status: 404 });
  if (repo.visibility === "PRIVATE") return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
  return NextResponse.json({ ok: true, repository: repo });
}

const patchSchema = z.object({
  title: z.string().min(2).optional(),
  abstract: z.string().optional(),
  keywords: z.array(z.string()).optional(),
  institution: z.string().optional(),
  docType: z.string().optional(),
  year: z.number().int().optional(),
  visibility: z.enum(["public", "private"]).optional(),
});

async function patchHandler(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id: raw } = await params;
  const userId = await getUserIdFromCookie(req);
  if (!userId) return unauthorized();
  const id = Number(raw);
  const repo = await prisma.repository.findUnique({ where: { id } });
  if (!repo) return NextResponse.json({ ok: false, error: "not_found" }, { status: 404 });
  if (repo.ownerId !== userId) return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
  const okCsrf = await validateCsrf(req as any)
  if (!okCsrf) return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 })
  const body = await req.json();
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ ok: false, error: "invalid_input" }, { status: 400 });
  const d = parsed.data;
  const s = (x?: string) => (x ? x.replace(/[<>]/g, "").trim() : x)
  const sanitized = {
    title: s(d.title),
    abstract: s(d.abstract),
    keywords: d.keywords,
    institution: s(d.institution),
    docType: s(d.docType),
    year: d.year,
    visibility: d.visibility,
  }
  const updated = await prisma.repository.update({
    where: { id },
    data: {
      title: sanitized.title,
      abstract: sanitized.abstract,
      keywords: sanitized.keywords,
      institution: sanitized.institution,
      docType: sanitized.docType,
      year: sanitized.year,
      visibility: sanitized.visibility ? (sanitized.visibility === "public" ? "PUBLIC" : "PRIVATE") : undefined,
    },
  });
  logger.info("repository_updated", { id })
  invalidatePrefix("edurepo:search:")
  await audit({ actorId: userId, action: "repository_updated", target: String(id) })
  return NextResponse.json({ ok: true, repository: updated });
}

async function deleteHandler(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id: raw } = await params;
  const userId = await getUserIdFromCookie(req);
  if (!userId) return unauthorized();
  const okCsrf = await validateCsrf(req as any)
  if (!okCsrf) return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 })
  const id = Number(raw);
  const repo = await prisma.repository.findUnique({ where: { id } });
  if (!repo) return NextResponse.json({ ok: false, error: "not_found" }, { status: 404 });
  if (repo.ownerId !== userId) return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
  await prisma.repository.delete({ where: { id } });
  logger.info("repository_deleted", { id })
  invalidatePrefix("edurepo:search:")
  await audit({ actorId: userId, action: "repository_deleted", target: String(id) })
  return NextResponse.json({ ok: true });
}

export const GET = withMetrics("/api/repos/[id]", getHandler)
export const PATCH = withMetrics("/api/repos/[id]", patchHandler)
export const DELETE = withMetrics("/api/repos/[id]", deleteHandler)
