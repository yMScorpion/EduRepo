import { NextRequest, NextResponse } from "next/server"
import { revalidatePath } from "next/cache"
import { prisma } from "@/lib/db"
import { COOKIE_NAME } from "@/lib/session"
import { withMetrics, jsonError } from "@/lib/api"

async function handler(req: NextRequest) {
  const token = req.cookies.get(COOKIE_NAME)?.value || ""
  if (!token) return jsonError("unauthorized")
  const session = await prisma.session.findUnique({ where: { token } })
  if (!session) return jsonError("unauthorized")
  const user = await prisma.user.findUnique({ where: { id: session.userId } })
  if (!user || user.role !== "ADMIN") return jsonError("forbidden")
  const url = new URL(req.url)
  const path = url.searchParams.get("path") || "/"
  revalidatePath(path)
  return NextResponse.json({ ok: true, path })
}

export const POST = withMetrics("/api/revalidate", handler)

