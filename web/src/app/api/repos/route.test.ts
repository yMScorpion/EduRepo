import { test, expect, vi, beforeEach } from "vitest"
import { NextRequest } from "next/server"

let cookieToken = ""

vi.mock("@/lib/db", () => {
  const session = { findUnique: vi.fn(async ({ where }: any) => (where?.token ? { userId: 42 } : null)) }
  const repository = { create: vi.fn(async ({ data }: any) => ({ id: 1001, ...data })) }
  return { prisma: { session, repository } }
})

vi.mock("next/headers", () => {
  return {
    cookies: async () => ({
      get: (name: string) => (name === "edurepo_session" && cookieToken ? { value: cookieToken } : undefined),
      set: () => {},
      delete: () => {},
    }),
  }
})

beforeEach(() => {
  cookieToken = ""
  delete (process.env as any).SESSION_SECRET
})


test("POST /api/repos rejeita CSRF inválido (403)", async () => {
  ;(process.env as any).SESSION_SECRET = "secret"
  cookieToken = "tok123"
  const mod = await import("./route")
  const payload = { title: "My Repo" }
  const req = new NextRequest("http://localhost/api/repos", {
    method: "POST",
    headers: { "content-type": "application/json", cookie: "edurepo_session=tok123", "x-csrf-token": "wrong" },
    body: JSON.stringify(payload),
  })
  const res = await mod.POST(req as any)
  expect(res.status).toBe(403)
})

test("POST /api/repos cria repositório e aplica idempotência", async () => {
  cookieToken = "tok42"
  delete (process.env as any).SESSION_SECRET
  await (await import("vitest")).vi.resetModules()
  const mod = await import("./route")
  const payload = { title: "<  Repo   >", visibility: "public" }
  const headers = { "content-type": "application/json", cookie: "edurepo_session=tok42", "idempotency-key": "abc" }
  const req1 = new NextRequest("http://localhost/api/repos", { method: "POST", headers, body: JSON.stringify(payload) })
  const req2 = new NextRequest("http://localhost/api/repos", { method: "POST", headers, body: JSON.stringify(payload) })
  const res1 = await mod.POST(req1 as any)
  const res2 = await mod.POST(req2 as any)
  const j1 = await res1.json()
  const j2 = await res2.json()
  expect(res1.status).toBe(201)
  expect(res2.status).toBe(201)
  expect(j1).toEqual(j2)
  const { prisma } = await import("../../../lib/db")
  const calls = (prisma as any).repository.create.mock.calls
  expect(calls.length).toBe(1)
  const dataArg = calls[0][0].data
  expect(dataArg.title).toBe("Repo")
  expect(dataArg.visibility).toBe("PUBLIC")
})

test("POST /api/repos idempotência concorrente cria uma vez", async () => {
  cookieToken = "tok42"
  ;(process.env as any).SESSION_SECRET = "secret"
  const mod = await import("./route")
  const csrf = (await import("crypto")).createHmac("sha256", "secret").update("tok42").digest("hex")
  const headers: any = { "content-type": "application/json", cookie: "edurepo_session=tok42", "idempotency-key": "concurrent", "x-csrf-token": csrf }
  const payload = { title: "Repo", visibility: "public" }
  const req1 = new NextRequest("http://localhost/api/repos", { method: "POST", headers, body: JSON.stringify(payload) })
  const req2 = new NextRequest("http://localhost/api/repos", { method: "POST", headers, body: JSON.stringify(payload) })
  const { prisma } = await import("../../../lib/db")
  ;(prisma as any).repository.create.mockImplementationOnce(async ({ data }: any) => { await new Promise(r => setTimeout(r, 50)); return { id: 2002, ...data } })
  const [r1, r2] = await Promise.all([mod.POST(req1 as any), mod.POST(req2 as any)])
  expect(r1.status).toBe(201)
  expect(r2.status).toBe(201)
  const j1 = await r1.json()
  const j2 = await r2.json()
  expect(j1).toEqual(j2)
})

test("POST /api/repos idempotência concorrente N=10", async () => {
  cookieToken = "tok42"
  ;(process.env as any).SESSION_SECRET = "secret"
  const mod = await import("./route")
  const csrf = (await import("crypto")).createHmac("sha256", "secret").update("tok42").digest("hex")
  const headers: any = { "content-type": "application/json", cookie: "edurepo_session=tok42", "idempotency-key": "n10", "x-csrf-token": csrf }
  const payload = { title: "Repo N10", visibility: "public" }
  const reqs = Array.from({ length: 10 }, () => new NextRequest("http://localhost/api/repos", { method: "POST", headers, body: JSON.stringify(payload) }))
  const { prisma } = await import("../../../lib/db")
  ;(prisma as any).repository.create.mockImplementationOnce(async ({ data }: any) => { await new Promise(r => setTimeout(r, 50)); return { id: 3003, ...data } })
  const resps = await Promise.all(reqs.map((r) => mod.POST(r as any)))
  for (const r of resps) expect(r.status).toBe(201)
  const js = await Promise.all(resps.map((r) => r.json()))
  for (const j of js) expect(j).toEqual(js[0])
})
