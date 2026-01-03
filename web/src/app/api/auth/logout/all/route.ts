import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { COOKIE_NAME } from "@/lib/session"
import { withMetrics, jsonError } from "@/lib/api"
import { audit } from "@/lib/audit"

async function handler(req: NextRequest) {
  const token = req.cookies.get(COOKIE_NAME)?.value || ""
  if (!token) return jsonError("unauthorized")
  const session = await prisma.session.findUnique({ where: { token } })
  if (!session) return jsonError("unauthorized")
  const user = await prisma.user.findUnique({ where: { id: session.userId } })
  if (!user || user.role !== "ADMIN") return jsonError("forbidden")
  const url = new URL(req.url)
  const targetUserId = url.searchParams.get("userId")
  if (targetUserId) {
    const uid = Number(targetUserId)
    await prisma.session.deleteMany({ where: { userId: uid } })
    await audit({ actorId: user.id, action: "logout_mass_user", target: String(uid) })
  } else {
    await prisma.session.deleteMany({})
    await audit({ actorId: user.id, action: "logout_mass_all" })
  }
  return NextResponse.json({ ok: true })
}

export const POST = withMetrics("/api/auth/logout/all", handler)

