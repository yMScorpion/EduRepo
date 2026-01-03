import { NextRequest, NextResponse } from "next/server";
import { withMetrics } from "@/lib/api";
import { prisma } from "@/lib/db";
import { COOKIE_NAME } from "@/lib/session";
import { DefaultStorage } from "@/lib/adapters";
import { incLabeled } from "@/lib/metrics";
import { audit } from "@/lib/audit";

async function getUserId(req: NextRequest) {
  const token = req.cookies.get(COOKIE_NAME)?.value;
  if (!token) return null;
  const session = await prisma.session.findUnique({ where: { token } });
  return session?.userId ?? null;
}

async function handler(req: NextRequest, { params }: { params: Promise<{ fileId: string }> }) {
  const { fileId } = await params;
  const id = Number(fileId);
  const file = await prisma.file.findUnique({ where: { id }, include: { version: { include: { repository: true } } } });
  if (!file) return NextResponse.json({ ok: false, error: "not_found" }, { status: 404 });
  if ((file as any).suspended) {
    incLabeled("file_download_block_total", { reason: "suspended" })
    await audit({ action: "file_download_blocked", target: String(file.id), meta: { reason: "suspended" } })
    return NextResponse.json({ ok: false, error: "suspended" }, { status: 423 })
  }
  const repo = file.version.repository;
  if (repo.visibility === "PRIVATE") {
    const userId = await getUserId(req);
    if (!userId) return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
    const isOwner = repo.ownerId === userId;
    const isCollaborator = !!(await prisma.collaborator.findFirst({ where: { repositoryId: repo.id, userId } }));
    if (!isOwner && !isCollaborator) return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
  }
  const url = await DefaultStorage.presignDownload(file.storagePath);
  return NextResponse.redirect(url, 302);
}

export const GET = withMetrics("/api/files/[fileId]/download", handler)
