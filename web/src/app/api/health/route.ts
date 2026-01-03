import { NextResponse } from "next/server"
import { withMetrics } from "@/lib/api"

async function handler() {
  return NextResponse.json({ ok: true, uptime: process.uptime() })
}

export const GET = withMetrics("/api/health", handler)
