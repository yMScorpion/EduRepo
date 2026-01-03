import { NextResponse } from "next/server"
import { withMetrics } from "@/lib/api"

async function handler() {
  const url = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"
  return NextResponse.json({ ok: true, NEXT_PUBLIC_APP_URL: url })
}

export const GET = withMetrics("/api/debug/env", handler)
