import { test, expect } from "vitest"
import { allow } from "../rate"

test("rate allow within limit (memory fallback)", async () => {
  const prev = process.env.REDIS_URL
  delete process.env.REDIS_URL
  const ip = "1.2.3.4"
  const key = "login"
  for (let i = 0; i < 5; i++) {
    const ok = await allow(ip, key, 5, 1000)
    expect(ok).toBe(true)
  }
  process.env.REDIS_URL = prev
})

test("rate blocks over limit (memory fallback)", async () => {
  const prev = process.env.REDIS_URL
  delete process.env.REDIS_URL
  const ip = "5.6.7.8"
  const key = "register"
  await allow(ip, key, 2, 1000)
  await allow(ip, key, 2, 1000)
  const ok = await allow(ip, key, 2, 1000)
  expect(ok).toBe(false)
  process.env.REDIS_URL = prev
})
