import { test, expect, vi, beforeEach } from "vitest"
import crypto from "crypto"
import { NextRequest } from "next/server"

let cookieToken = ""

vi.mock("@/lib/db", () => {
  const session = { findUnique: vi.fn(async ({ where }: any) => (where?.token ? { userId: 11 } : null)) }
  const version = { findUnique: vi.fn(async ({ where }: any) => ({ id: where.id, repositoryId: 77, repository: { id: 77, ownerId: 11 } })) }
  const collaborator = { findFirst: vi.fn(async () => ({ id: 1, role: "maintainer" })) }
  const file = { create: vi.fn(async ({ data }: any) => ({ id: 9001, ...data })) }
  return { prisma: { session, version, collaborator, file } }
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

test("files/complete exige CSRF e usa idempotência", async () => {
  ;(process.env as any).SESSION_SECRET = "secret"
  cookieToken = "tok11"
  vi.resetModules()
  const mod = await import("./route")
  const csrf = crypto.createHmac("sha256", "secret").update("tok11").digest("hex")
  const headers = { "content-type": "application/json", cookie: "edurepo_session=tok11", "x-csrf-token": csrf, "idempotency-key": "idem1" }
  const body = JSON.stringify({ filename: "< a.pdf >", sizeBytes: 123, type: "main", storagePath: "p" })
  const req1 = new NextRequest("http://localhost/api/versions/55/files/complete", { method: "POST", headers, body })
  const req2 = new NextRequest("http://localhost/api/versions/55/files/complete", { method: "POST", headers, body })
  const res1 = await mod.POST(req1 as any, { params: Promise.resolve({ versionId: "55" }) } as any)
  const res2 = await mod.POST(req2 as any, { params: Promise.resolve({ versionId: "55" }) } as any)
  expect(res1.status).toBe(201)
  expect(res2.status).toBe(201)
  const { prisma } = await import("../../../../../../lib/db")
  const calls = (prisma as any).file.create.mock.calls
  expect(calls.length).toBe(1)
})

test("files/complete idempotência concorrente", async () => {
  ;(process.env as any).SESSION_SECRET = "secret"
  cookieToken = "tok11"
  vi.resetModules()
  const mod = await import("./route")
  const csrf = crypto.createHmac("sha256", "secret").update("tok11").digest("hex")
  const headers: any = { "content-type": "application/json", cookie: "edurepo_session=tok11", "x-csrf-token": csrf, "idempotency-key": "concurrent" }
  const body = JSON.stringify({ filename: "b.txt", sizeBytes: 123, type: "main", storagePath: "p" })
  const req1 = new NextRequest("http://localhost/api/versions/55/files/complete", { method: "POST", headers, body })
  const req2 = new NextRequest("http://localhost/api/versions/55/files/complete", { method: "POST", headers, body })
  const { prisma } = await import("../../../../../../lib/db")
  ;(prisma as any).file.create.mockImplementationOnce(async ({ data }: any) => { await new Promise(r => setTimeout(r, 50)); return { id: 9002, ...data } })
  const [r1, r2] = await Promise.all([
    mod.POST(req1 as any, { params: Promise.resolve({ versionId: "55" }) } as any),
    mod.POST(req2 as any, { params: Promise.resolve({ versionId: "55" }) } as any),
  ])
  expect(r1.status).toBe(201)
  expect(r2.status).toBe(201)
  const j1 = await r1.json()
  const j2 = await r2.json()
  expect(j1).toEqual(j2)
})

test("files/complete idempotência concorrente N=10", async () => {
  ;(process.env as any).SESSION_SECRET = "secret"
  cookieToken = "tok11"
  vi.resetModules()
  const mod = await import("./route")
  const csrf = crypto.createHmac("sha256", "secret").update("tok11").digest("hex")
  const headers: any = { "content-type": "application/json", cookie: "edurepo_session=tok11", "x-csrf-token": csrf, "idempotency-key": "n10" }
  const body = JSON.stringify({ filename: "b.txt", sizeBytes: 123, type: "main", storagePath: "p" })
  const reqs = Array.from({ length: 10 }, () => new NextRequest("http://localhost/api/versions/55/files/complete", { method: "POST", headers, body }))
  const { prisma } = await import("../../../../../../lib/db")
  ;(prisma as any).file.create.mockImplementationOnce(async ({ data }: any) => { await new Promise(r => setTimeout(r, 50)); return { id: 9003, ...data } })
  const resps = await Promise.all(reqs.map((r) => mod.POST(r as any, { params: Promise.resolve({ versionId: "55" }) } as any)))
  for (const r of resps) expect(r.status).toBe(201)
  const js = await Promise.all(resps.map((r) => r.json()))
  for (const j of js) expect(j).toEqual(js[0])
})
