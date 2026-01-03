import { NextRequest } from "next/server"
import { prisma } from "@/lib/db"
import { withMetrics, jsonOk, jsonError } from "@/lib/api"

async function handler(req: NextRequest) {
  const url = new URL(req.url)
  const actorId = url.searchParams.get("actorId")
  const action = url.searchParams.get("action")
  const page = Number(url.searchParams.get("page") || "1") || 1
  const pageSize = Math.min(100, Math.max(1, Number(url.searchParams.get("pageSize") || "20")))
  const where: any = {}
  if (actorId) where.actorId = Number(actorId)
  if (action) where.action = action
  try {
    const [items, total] = await Promise.all([
      (prisma as any).auditEvent.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * pageSize, take: pageSize }),
      (prisma as any).auditEvent.count({ where }),
    ])
    return jsonOk({ ok: true, items, page, pageSize, total })
  } catch {
    return jsonError("internal_error")
  }
}

export const GET = withMetrics("/api/audit", handler)
