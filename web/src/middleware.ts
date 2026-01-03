import { NextResponse } from "next/server"
import type { NextRequest } from "next/server"

export function middleware(req: NextRequest) {
  const res = NextResponse.next()
  res.headers.set("X-Content-Type-Options", "nosniff")
  res.headers.set("Referrer-Policy", "strict-origin-when-cross-origin")
  res.headers.set("Permissions-Policy", "geolocation=(), microphone=(), camera=()")
  const csp = [
    "default-src 'self'",
    "img-src 'self' data:",
    "script-src 'self' 'unsafe-inline'",
    "style-src 'self' 'unsafe-inline'",
    "connect-src 'self'",
    "frame-ancestors 'none'",
  ].join("; ")
  res.headers.set("Content-Security-Policy", csp)
  const rid = req.headers.get("x-request-id") || (globalThis.crypto?.randomUUID ? globalThis.crypto.randomUUID() : String(Date.now()))
  res.headers.set("X-Request-ID", rid)
  const origin = req.headers.get("origin") || ""
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || ""
  if (origin && appUrl && origin === appUrl) {
    res.headers.set("Access-Control-Allow-Origin", origin)
    res.headers.set("Access-Control-Allow-Headers", "content-type,x-csrf-token,idempotency-key")
    res.headers.set("Access-Control-Allow-Methods", "GET,POST,PATCH,DELETE,OPTIONS")
  }
  res.headers.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains; preload")
  return res
}

export const config = {
  matcher: ["/(.*)"]
}
