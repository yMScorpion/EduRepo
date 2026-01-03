import { test, expect, vi, beforeEach } from "vitest"
import crypto from "crypto"
import { NextRequest } from "next/server"

let cookieToken = ""

vi.mock("@/lib/session", () => {
  return {
    COOKIE_NAME: "edurepo_session",
    destroySession: vi.fn(async () => {}),
    clearSessionCookie: vi.fn(async () => {}),
    validateCsrf: async (req: Request) => {
      const csrf = req.headers.get("x-csrf-token") || ""
      return !!csrf
    },
  }
})

beforeEach(() => {
  cookieToken = ""
  delete (process.env as any).SESSION_SECRET
})

test("logout exige CSRF", async () => {
  ;(process.env as any).SESSION_SECRET = "secret"
  cookieToken = "tokX"
  vi.resetModules()
  const mod = await import("./route")
  const headers: any = { cookie: "edurepo_session=tokX" }
  const req = new NextRequest("http://localhost/api/auth/logout", { method: "POST", headers })
  const res = await mod.POST(req as any)
  expect(res.status).toBe(403)
})

test("logout com CSRF válido retorna 200", async () => {
  ;(process.env as any).SESSION_SECRET = "secret"
  cookieToken = "tokX"
  vi.resetModules()
  const mod = await import("./route")
  const csrf = crypto.createHmac("sha256", "secret").update("tokX").digest("hex")
  const headers: any = { cookie: "edurepo_session=tokX", "x-csrf-token": csrf }
  const req = new NextRequest("http://localhost/api/auth/logout", { method: "POST", headers })
  const res = await mod.POST(req as any)
  expect(res.status).toBe(200)
})

