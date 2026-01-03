import { NextRequest, NextResponse } from "next/server"
import { withMetrics, jsonError } from "@/lib/api"
import { incLabeled } from "@/lib/metrics"
import { prisma } from "@/lib/db"
import { COOKIE_NAME } from "@/lib/session"

async function handler(req: NextRequest) {
  const token = req.cookies.get(COOKIE_NAME)?.value || ""
  if (!token) return jsonError("unauthorized")
  const session = await prisma.session.findUnique({ where: { token } })
  if (!session) return jsonError("unauthorized")
  const user = await prisma.user.findUnique({ where: { id: session.userId } })
  if (!user || user.role !== "ADMIN") return jsonError("forbidden")
  const items = await (prisma as any).fileScan.findMany({ where: { status: "infected" }, orderBy: { scannedAt: "desc" }, take: 100, include: { file: { include: { version: { include: { repository: true } } } } } })
  const totalPending = await (prisma as any).file.count({ where: { suspended: true } })
  incLabeled("file_review_list_total", { count: String(items.length) })
  return NextResponse.json({ ok: true, totalPending, items })
}

export const GET = withMetrics("/api/moderation/files", handler)
