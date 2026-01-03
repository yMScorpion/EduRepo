import { NextRequest, NextResponse } from "next/server";
import { withMetrics } from "@/lib/api";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { COOKIE_NAME, validateCsrf } from "@/lib/session";
import { logger } from "@/lib/logger";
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

const schema = z.object({ userId: z.number().int(), role: z.enum(["maintainer", "contributor", "viewer"]) });

async function handler(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id: raw } = await params;
  const requesterId = await getUserIdFromCookie(req);
  if (!requesterId) return unauthorized();
  const repoId = Number(raw);
  const repo = await prisma.repository.findUnique({ where: { id: repoId } });
  if (!repo) return NextResponse.json({ ok: false, error: "not_found" }, { status: 404 });
  if (repo.ownerId !== requesterId) return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
  const okCsrf = await validateCsrf(req as any)
  if (!okCsrf) return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 })
  const body = await req.json();
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ ok: false, error: "invalid_input" }, { status: 400 });
  const { userId, role } = parsed.data;
  const existing = await prisma.collaborator.findFirst({ where: { repositoryId: repoId, userId } });
  if (existing) {
    const updated = await prisma.collaborator.update({ where: { id: existing.id }, data: { role } });
    logger.info("collaborator_updated", { repoId, targetUserId: userId, role })
    await audit({ actorId: requesterId, action: "collaborator_updated", target: String(repoId), meta: { targetUserId: userId, role } })
    return NextResponse.json({ ok: true, collaborator: updated });
  }
  const created = await prisma.collaborator.create({ data: { repositoryId: repoId, userId, role } });
  logger.info("collaborator_added", { repoId, targetUserId: userId, role })
  await audit({ actorId: requesterId, action: "collaborator_added", target: String(repoId), meta: { targetUserId: userId, role } })
  return NextResponse.json({ ok: true, collaborator: created }, { status: 201 });
}

export const POST = withMetrics("/api/repos/[id]/collaborators", handler)
