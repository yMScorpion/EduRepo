import { parseJson } from "../api"
import { test, expect } from "vitest"
import { z } from "zod"

class MockReq {
  constructor(private body: any, private headersObj: Record<string,string> = { "content-type": "application/json", "content-length": "10" }) {}
  headers = { get: (k: string) => this.headersObj[k.toLowerCase()] || this.headersObj[k] || null }
  async json() { return this.body }
}

test("parseJson ok", async () => {
  const schema = z.object({ x: z.number() })
  const r = new MockReq({ x: 1 }) as any
  const res = await parseJson(r, schema)
  expect(res.ok).toBe(true)
})

test("parseJson invalid", async () => {
  const schema = z.object({ x: z.number() })
  const r = new MockReq({ x: "a" }) as any
  const res = await parseJson(r, schema)
  expect(res.ok).toBe(false)
})
