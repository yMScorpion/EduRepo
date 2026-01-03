import { test, expect, vi, beforeEach } from "vitest"
import crypto from "crypto"
import { NextRequest } from "next/server"

let cookieToken = ""

vi.mock("@/lib/db", () => {
  const session = { findUnique: vi.fn(async ({ where }: any) => (where?.token ? { userId: 7 } : null)) }
  const repository = {
    findUnique: vi.fn(async ({ where }: any) => ({ id: where.id, ownerId: 7, visibility: "PUBLIC", title: "Old" })),
    update: vi.fn(async ({ data, where }: any) => ({ id: where.id, ...data })),
    delete: vi.fn(async () => ({})),
  }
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

test("PATCH /api/repos/:id rejeita CSRF inválido (403)", async () => {
  ;(process.env as any).SESSION_SECRET = "secret"
  cookieToken = "tok7"
  vi.resetModules()
  const mod = await import("./route")
  const req = new NextRequest("http://localhost/api/repos/123", {
    method: "PATCH",
    headers: { "content-type": "application/json", cookie: "edurepo_session=tok7", "x-csrf-token": "wrong" },
    body: JSON.stringify({ title: "New" }),
  })
  const res = await mod.PATCH(req as any, { params: Promise.resolve({ id: "123" }) } as any)
  expect(res.status).toBe(403)
})

test("PATCH /api/repos/:id atualiza e sanitiza campos", async () => {
  cookieToken = "tok7"
  ;(process.env as any).SESSION_SECRET = "secret"
  const mod = await import("./route")
  const csrf = crypto.createHmac("sha256", "secret").update("tok7").digest("hex")
  const req = new NextRequest("http://localhost/api/repos/10", {
    method: "PATCH",
    headers: { "content-type": "application/json", cookie: "edurepo_session=tok7", "x-csrf-token": csrf },
    body: JSON.stringify({ title: "  < New >  ", visibility: "private" }),
  })
  const res = await mod.PATCH(req as any, { params: Promise.resolve({ id: "10" }) } as any)
  expect(res.status).toBe(200)
  const { prisma } = await import("../../../../lib/db")
  const args = (prisma as any).repository.update.mock.calls[0][0]
  expect(args.data.title).toBe("New")
  expect(args.data.visibility).toBe("PRIVATE")
})

test("DELETE /api/repos/:id exige CSRF e remove", async () => {
  ;(process.env as any).SESSION_SECRET = "secret"
  cookieToken = "tok7"
  const mod = await import("./route")
  const csrf = crypto.createHmac("sha256", "secret").update("tok7").digest("hex")
  const req = new NextRequest("http://localhost/api/repos/20", {
    method: "DELETE",
    headers: { cookie: "edurepo_session=tok7", "x-csrf-token": csrf },
  })
  const res = await mod.DELETE(req as any, { params: Promise.resolve({ id: "20" }) } as any)
  expect(res.status).toBe(200)
  const { prisma } = await import("../../../../lib/db")
  expect((prisma as any).repository.delete).toHaveBeenCalled()
})
