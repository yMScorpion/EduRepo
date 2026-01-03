import { NextRequest, NextResponse } from "next/server"
import { withMetrics, jsonError } from "@/lib/api"
import { prisma } from "@/lib/db"
import { COOKIE_NAME } from "@/lib/session"
import { audit } from "@/lib/audit"
import { incLabeled } from "@/lib/metrics"

async function handler(req: NextRequest, { params }: { params: Promise<{ fileId: string }> }) {
  const token = req.cookies.get(COOKIE_NAME)?.value || ""
  if (!token) return jsonError("unauthorized")
  const session = await prisma.session.findUnique({ where: { token } })
  if (!session) return jsonError("unauthorized")
  const user = await prisma.user.findUnique({ where: { id: session.userId } })
  if (!user || user.role !== "ADMIN") return jsonError("forbidden")
  const { fileId } = await params
  const id = Number(fileId)
  const file = await prisma.file.findUnique({ where: { id } })
  if (!file) return NextResponse.json({ ok: false, error: "not_found" }, { status: 404 })
  await (prisma as any).file.update({ where: { id }, data: { suspended: false } })
  try { await (prisma as any).fileScan.update({ where: { fileId: id }, data: { status: "clean", details: `manual_resolve_by=${user.id}` } }) } catch {}
  await audit({ actorId: user.id, action: "file_review_resolved", target: String(id) })
  incLabeled("file_review_resolved_total", { action: "manual" })
  return NextResponse.json({ ok: true })
}

export const POST = withMetrics("/api/moderation/files/[fileId]/resolve", handler)
