import { z } from "zod"
import { NextRequest, NextResponse } from "next/server"
import { errorResponse } from "@/lib/errors"
import { incLabeled, observe } from "@/lib/metrics"
import { logger } from "@/lib/logger"

export async function parseJson<T>(req: NextRequest, schema: z.ZodSchema<T>) {
  const ct = req.headers.get("content-type") || ""
  if (!ct.includes("application/json")) return { ok: false as const, error: errorResponse("bad_request", "invalid_content_type") }
  const rawLen = req.headers.get("content-length")
  if (!rawLen) return { ok: false as const, error: errorResponse("bad_request", "missing_content_length") }
  const len = Number(rawLen || "0")
  const limit = Number(process.env.JSON_BODY_LIMIT_BYTES || 1024 * 1024)
  if (len > limit) return { ok: false as const, error: errorResponse("bad_request", "payload_too_large") }
  const body = await req.json()
  const parsed = schema.safeParse(body)
  if (!parsed.success) return { ok: false as const, error: errorResponse("bad_request", "invalid_input") }
  return { ok: true as const, data: parsed.data }
}

export function jsonOk(data: unknown = { ok: true }) {
  return NextResponse.json(data)
}

export function jsonError(code: Parameters<typeof errorResponse>[0], message?: string) {
  return errorResponse(code, message)
}

export function withMetrics<TArgs extends any[], TRes extends Response>(route: string, fn: (...args: TArgs) => Promise<TRes>): (...args: TArgs) => Promise<TRes> {
  return (async (...args: TArgs) => {
    const start = Date.now()
    try {
      const res = await fn(...args)
      const status = res.status ?? 200
      const req = (args[0] as any) as NextRequest | undefined
      const rid = req?.headers?.get?.("x-request-id") || ""
      incLabeled("http_requests_total", { route, status: String(status) })
      observe(route, Date.now() - start)
      const err = res.headers.get("x-error-code") || undefined
      if (err) incLabeled("http_errors_total", { route, error_code: err })
      logger.info("http_request", { route, status, duration_ms: Date.now() - start, request_id: rid, error_code: err })
      return res
    } catch (e: any) {
      incLabeled("http_requests_total", { route, status: "500" })
      observe(route, Date.now() - start)
      const req = (args[0] as any) as NextRequest | undefined
      const rid = req?.headers?.get?.("x-request-id") || ""
      logger.error("http_request_error", { route, duration_ms: Date.now() - start, request_id: rid, message: String(e?.message || e) })
      throw e
    }
  })
}
