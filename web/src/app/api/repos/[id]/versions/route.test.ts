import { test, expect, vi, beforeEach } from "vitest"
import crypto from "crypto"
import { NextRequest } from "next/server"

let cookieToken = ""

vi.mock("@/lib/db", () => {
  const session = { findUnique: vi.fn(async ({ where }: any) => (where?.token ? { userId: 9 } : null)) }
  const repository = {
    findUnique: vi.fn(async ({ where }: any) => ({ id: where.id, ownerId: 9, visibility: "PUBLIC" })),
  }
  const version = {
    create: vi.fn(async ({ data }: any) => ({ id: 501, ...data })),
    findMany: vi.fn(async () => []),
  }
  const collaborator = { findFirst: vi.fn(async () => null) }
  return { prisma: { session, repository, version, collaborator } }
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

test("POST /api/repos/:id/versions rejeita CSRF inválido (403)", async () => {
  ;(process.env as any).SESSION_SECRET = "secret"
  cookieToken = "tok9"
  vi.resetModules()
  const mod = await import("./route")
  const req = new NextRequest("http://localhost/api/repos/33/versions", {
    method: "POST",
    headers: { "content-type": "application/json", cookie: "edurepo_session=tok9", "x-csrf-token": "wrong" },
    body: JSON.stringify({ tag: "v1" }),
  })
  const res = await mod.POST(req as any, { params: Promise.resolve({ id: "33" }) } as any)
  expect(res.status).toBe(403)
})

test("POST /api/repos/:id/versions cria versão com idempotência", async () => {
  cookieToken = "tok9"
  ;(process.env as any).SESSION_SECRET = "secret"
  const mod = await import("./route")
  const headers = { "content-type": "application/json", cookie: "edurepo_session=tok9", "idempotency-key": "xyz" }
  const csrf = crypto.createHmac("sha256", "secret").update("tok9").digest("hex")
  ;(headers as any)["x-csrf-token"] = csrf
  const body = JSON.stringify({ tag: "< v1 >", notes: "n" })
  const req1 = new NextRequest("http://localhost/api/repos/5/versions", { method: "POST", headers, body })
  const req2 = new NextRequest("http://localhost/api/repos/5/versions", { method: "POST", headers, body })
  const res1 = await mod.POST(req1 as any, { params: Promise.resolve({ id: "5" }) } as any)
  const res2 = await mod.POST(req2 as any, { params: Promise.resolve({ id: "5" }) } as any)
  expect(res1.status).toBe(201)
  expect(res2.status).toBe(201)
  const { prisma } = await import("../../../../../lib/db")
  const calls = (prisma as any).version.create.mock.calls
  expect(calls.length).toBe(1)
})

test("POST /api/repos/:id/versions idempotência concorrente", async () => {
  cookieToken = "tok9"
  ;(process.env as any).SESSION_SECRET = "secret"
  const mod = await import("./route")
  const headers: any = { "content-type": "application/json", cookie: "edurepo_session=tok9", "idempotency-key": "concurrent" }
  headers["x-csrf-token"] = crypto.createHmac("sha256", "secret").update("tok9").digest("hex")
  const body = JSON.stringify({ tag: "v2", notes: "n" })
  const req1 = new NextRequest("http://localhost/api/repos/5/versions", { method: "POST", headers, body })
  const req2 = new NextRequest("http://localhost/api/repos/5/versions", { method: "POST", headers, body })
  const { prisma } = await import("../../../../../lib/db")
  ;(prisma as any).version.create.mockImplementationOnce(async ({ data }: any) => { await new Promise(r => setTimeout(r, 50)); return { id: 777, ...data } })
  const [r1, r2] = await Promise.all([
    mod.POST(req1 as any, { params: Promise.resolve({ id: "5" }) } as any),
    mod.POST(req2 as any, { params: Promise.resolve({ id: "5" }) } as any),
  ])
  expect(r1.status).toBe(201)
  expect(r2.status).toBe(201)
  const j1 = await r1.json()
  const j2 = await r2.json()
  expect(j1).toEqual(j2)
})

test("POST /api/repos/:id/versions idempotência concorrente N=10", async () => {
  cookieToken = "tok9"
  ;(process.env as any).SESSION_SECRET = "secret"
  const mod = await import("./route")
  const headers: any = { "content-type": "application/json", cookie: "edurepo_session=tok9", "idempotency-key": "n10" }
  headers["x-csrf-token"] = crypto.createHmac("sha256", "secret").update("tok9").digest("hex")
  const body = JSON.stringify({ tag: "vN10", notes: "n" })
  const reqs = Array.from({ length: 10 }, () => new NextRequest("http://localhost/api/repos/5/versions", { method: "POST", headers, body }))
  const { prisma } = await import("../../../../../lib/db")
  ;(prisma as any).version.create.mockImplementationOnce(async ({ data }: any) => { await new Promise(r => setTimeout(r, 50)); return { id: 888, ...data } })
  const resps = await Promise.all(reqs.map((r) => mod.POST(r as any, { params: Promise.resolve({ id: "5" }) } as any)))
  for (const r of resps) expect(r.status).toBe(201)
  const js = await Promise.all(resps.map((r) => r.json()))
  for (const j of js) expect(j).toEqual(js[0])
})

test("GET /api/repos/:id/versions proíbe repo privado", async () => {
  const { prisma } = await import("../../../../../lib/db")
  ;(prisma as any).repository.findUnique.mockResolvedValueOnce({ id: 1, visibility: "PRIVATE" })
  const mod = await import("./route")
  const req = new NextRequest("http://localhost/api/repos/1/versions")
  const res = await mod.GET(req as any, { params: Promise.resolve({ id: "1" }) } as any)
  expect(res.status).toBe(403)
})
