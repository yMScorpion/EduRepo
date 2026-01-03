import * as cache from "../cache"
import { test, expect } from "vitest"

test("cache set/get with ttl", async () => {
  cache.set("k", 123, 50)
  expect(cache.get<number>("k")).toBe(123)
})

test("cache expires", async () => {
  cache.set("x", "y", 5)
  await new Promise(r => setTimeout(r, 10))
  expect(cache.get<string>("x")).toBe(undefined)
})
