import { test, expect } from "vitest"
import { allow } from "../rate"

test("rate memory fallback still works when Redis not set", async () => {
  const prev = process.env.REDIS_URL
  delete process.env.REDIS_URL
  const ok1 = await allow("1.1.1.1","login",1,1000)
  const ok2 = await allow("1.1.1.1","login",1,1000)
  expect(ok1).toBe(true)
  expect(ok2).toBe(false)
  process.env.REDIS_URL = prev
})
