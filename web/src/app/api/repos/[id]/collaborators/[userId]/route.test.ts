import { test, expect, vi, beforeEach } from "vitest"
import crypto from "crypto"
import { NextRequest } from "next/server"

let cookieToken = ""

vi.mock("@/lib/db", () => {
  const session = { findUnique: vi.fn(async ({ where }: any) => (where?.token ? { userId: 11 } : null)) }
  const repository = { findUnique: vi.fn(async ({ where }: any) => ({ id: where.id, ownerId: 11 })) }
  const collaborator = { deleteMany: vi.fn(async () => ({ count: 1 })) }
  return { prisma: { session, repository, collaborator } }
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

test("DELETE colaborador exige CSRF", async () => {
  ;(process.env as any).SESSION_SECRET = "secret"
  cookieToken = "tok11"
  vi.resetModules()
  const mod = await import("./route")
  const headers: any = { cookie: "edurepo_session=tok11" }
  const req = new NextRequest("http://localhost/api/repos/77/collaborators/22", { method: "DELETE", headers })
  const res = await mod.DELETE(req as any, { params: Promise.resolve({ id: "77", userId: "22" }) } as any)
  expect(res.status).toBe(403)
})

test("DELETE colaborador com CSRF válido retorna 200", async () => {
  ;(process.env as any).SESSION_SECRET = "secret"
  cookieToken = "tok11"
  vi.resetModules()
  const mod = await import("./route")
  const csrf = crypto.createHmac("sha256", "secret").update("tok11").digest("hex")
  const headers: any = { cookie: "edurepo_session=tok11", "x-csrf-token": csrf }
  const req = new NextRequest("http://localhost/api/repos/77/collaborators/22", { method: "DELETE", headers })
  const res = await mod.DELETE(req as any, { params: Promise.resolve({ id: "77", userId: "22" }) } as any)
  expect(res.status).toBe(200)
})

