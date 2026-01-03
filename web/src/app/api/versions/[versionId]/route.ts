import { NextRequest, NextResponse } from "next/server";
import { withMetrics } from "@/lib/api";
import { prisma } from "@/lib/db";

async function handler(_: NextRequest, { params }: { params: Promise<{ versionId: string }> }) {
  const { versionId: raw } = await params;
  const id = Number(raw);
  const version = await prisma.version.findUnique({ where: { id }, include: { repository: true, files: true } });
  if (!version) return NextResponse.json({ ok: false, error: "not_found" }, { status: 404 });
  if (version.repository.visibility === "PRIVATE") return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
  return NextResponse.json({ ok: true, version });
}

export const GET = withMetrics("/api/versions/[versionId]", handler)
