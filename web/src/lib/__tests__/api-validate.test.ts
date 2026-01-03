import { test, expect } from "vitest"
import { parseJson } from "../api"

class MockReq {
  constructor(private headersObj: Record<string,string>, private body: any) {}
  headers = { get: (k: string) => this.headersObj[k.toLowerCase()] || this.headersObj[k] || null }
  async json() { return this.body }
}

test("parseJson rejects wrong content-type", async () => {
  const r = new MockReq({ "content-type": "text/plain" }, { x: 1 }) as any
  const schema = { safeParse: () => ({ success: true, data: { x: 1 } }) } as any
  const res = await parseJson(r, schema)
  expect(res.ok).toBe(false)
})

test("parseJson rejects large payload", async () => {
  const r = new MockReq({ "content-type": "application/json", "content-length": String(2*1024*1024) }, { x: 1 }) as any
  const schema = { safeParse: () => ({ success: true, data: { x: 1 } }) } as any
  const res = await parseJson(r, schema)
  expect(res.ok).toBe(false)
})
