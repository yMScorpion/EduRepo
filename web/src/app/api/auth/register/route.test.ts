import { test, expect, vi, beforeEach } from "vitest"
import { NextRequest } from "next/server"

vi.mock("@/lib/auth", () => {
  return {
    registerUser: vi.fn(async (email: string, password: string, name: string) => ({ ok: true, userId: 1234 }))
  }
})

beforeEach(() => {
  delete (process.env as any).REDIS_URL
})

test("POST /api/auth/register idempotência concorrente N=10", async () => {
  const mod = await import("./route")
  const headers: any = { "content-type": "application/json", "idempotency-key": "n10", "x-forwarded-for": "1.2.3.4" }
  const body = JSON.stringify({ email: "n10@example.com", password: "Password123!", name: "N10" })
  const reqs = Array.from({ length: 10 }, () => new NextRequest("http://localhost/api/auth/register", { method: "POST", headers, body }))
  const resps = await Promise.all(reqs.map((r) => mod.POST(r as any)))
  for (const r of resps) expect(r.status).toBe(201)
  const js = await Promise.all(resps.map((r) => r.json()))
  for (const j of js) expect(j).toEqual(js[0])
  const { registerUser } = await import("@/lib/auth")
  expect((registerUser as any).mock.calls.length).toBe(1)
})

