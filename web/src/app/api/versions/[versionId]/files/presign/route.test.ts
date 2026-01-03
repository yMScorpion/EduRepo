import { test, expect, vi, beforeEach } from "vitest"
import crypto from "crypto"
import { NextRequest } from "next/server"

let cookieToken = ""

vi.mock("@/lib/db", () => {
  const session = { findUnique: vi.fn(async ({ where }: any) => (where?.token ? { userId: 11 } : null)) }
  const version = { findUnique: vi.fn(async ({ where }: any) => ({ id: where.id, tag: "v1", repositoryId: 77, repository: { id: 77, ownerId: 11 } })) }
  const collaborator = { findFirst: vi.fn(async () => ({ id: 1, role: "maintainer" })) }
  return { prisma: { session, version, collaborator } }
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

test("files/presign exige CSRF quando SESSION_SECRET setado", async () => {
  ;(process.env as any).SESSION_SECRET = "secret"
  cookieToken = "tok11"
  vi.resetModules()
  const mod = await import("./route")
  const headers = { "content-type": "application/json", cookie: "edurepo_session=tok11" }
  const body = JSON.stringify({ filename: "a.pdf", mimeType: "application/pdf", type: "main" })
  const req = new NextRequest("http://localhost/api/versions/55/files/presign", { method: "POST", headers, body })
  const res = await mod.POST(req as any, { params: Promise.resolve({ versionId: "55" }) } as any)
  expect(res.status).toBe(403)
})

test("files/presign rejeita filename inválido", async () => {
  ;(process.env as any).SESSION_SECRET = "secret"
  cookieToken = "tok11"
  vi.resetModules()
  const mod = await import("./route")
  const csrf = crypto.createHmac("sha256", "secret").update("tok11").digest("hex")
  const headers: any = { "content-type": "application/json", cookie: "edurepo_session=tok11", "x-csrf-token": csrf }
  const body = JSON.stringify({ filename: "a/b.pdf", mimeType: "application/pdf", type: "main" })
  const req = new NextRequest("http://localhost/api/versions/55/files/presign", { method: "POST", headers, body })
  const res = await mod.POST(req as any, { params: Promise.resolve({ versionId: "55" }) } as any)
  expect(res.status).toBe(400)
})

test("files/presign válido retorna 200", async () => {
  ;(process.env as any).SESSION_SECRET = "secret"
  cookieToken = "tok11"
  vi.resetModules()
  const mod = await import("./route")
  const csrf = crypto.createHmac("sha256", "secret").update("tok11").digest("hex")
  const headers: any = { "content-type": "application/json", cookie: "edurepo_session=tok11", "x-csrf-token": csrf }
  const body = JSON.stringify({ filename: "a.pdf", mimeType: "application/pdf", type: "main" })
  const req = new NextRequest("http://localhost/api/versions/55/files/presign", { method: "POST", headers, body })
  const res = await mod.POST(req as any, { params: Promise.resolve({ versionId: "55" }) } as any)
  expect(res.status).toBe(200)
})

