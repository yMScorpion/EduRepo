import { NextRequest, NextResponse } from "next/server";
import { withMetrics } from "@/lib/api";
import { prisma } from "@/lib/db";
import { COOKIE_NAME, validateCsrf } from "@/lib/session";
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

async function handler(req: NextRequest, { params }: { params: Promise<{ id: string; userId: string }> }) {
  const { id, userId: target } = await params;
  const requesterId = await getUserIdFromCookie(req);
  if (!requesterId) return unauthorized();
  const repoId = Number(id);
  const targetUserId = Number(target);
  const repo = await prisma.repository.findUnique({ where: { id: repoId } });
  if (!repo) return NextResponse.json({ ok: false, error: "not_found" }, { status: 404 });
  if (repo.ownerId !== requesterId) return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
  const okCsrf = await validateCsrf(req as any)
  if (!okCsrf) return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 })
  await prisma.collaborator.deleteMany({ where: { repositoryId: repoId, userId: targetUserId } });
  await audit({ actorId: requesterId, action: "collaborator_removed", target: String(repoId), meta: { targetUserId } })
  return NextResponse.json({ ok: true });
}

export const DELETE = withMetrics("/api/repos/[id]/collaborators/[userId]", handler)
