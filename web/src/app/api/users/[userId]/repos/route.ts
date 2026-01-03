import { NextRequest, NextResponse } from "next/server";
import { withMetrics } from "@/lib/api";
import { prisma } from "@/lib/db";

async function handler(_: NextRequest, { params }: { params: Promise<{ userId: string }> }) {
  const { userId: raw } = await params;
  const userId = Number(raw);
  const repos = await prisma.repository.findMany({ where: { ownerId: userId, visibility: "PUBLIC" } });
  return NextResponse.json({ ok: true, repositories: repos });
}

export const GET = withMetrics("/api/users/[userId]/repos", handler)
