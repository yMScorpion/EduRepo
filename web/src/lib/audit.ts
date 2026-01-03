import { logger } from "@/lib/logger"
import { prisma } from "@/lib/db"
import { headers } from "next/headers"

export type AuditEvent = {
  actorId?: number
  action: string
  target?: string
  meta?: Record<string, unknown>
}

export async function audit(event: AuditEvent) {
  logger.info("audit", event)
  try {
    const h = await headers()
    const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || undefined
    const ua = h.get("user-agent") || undefined
    await (prisma as any).auditEvent.create({ data: { actorId: event.actorId, action: event.action, target: event.target, meta: event.meta || undefined, ip, userAgent: ua } })
  } catch {}
}
