import { test, expect } from "vitest"
import { DefaultCache } from "../adapters"

test("idempotency cache stores and returns same response", () => {
  const key = "edurepo:idemp:test:abc"
  const resp = { ok: true, id: 123 }
  DefaultCache.set(key, resp, 60000)
  const got = DefaultCache.get<typeof resp>(key)
  expect(got).toEqual(resp)
})
