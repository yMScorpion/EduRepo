import { cfg } from "../config"
import { test, expect } from "vitest"

test("cfg loads defaults", () => {
  expect(cfg.nodeEnv).not.toBe(undefined)
  expect(cfg.appUrl).toMatch(/http/)
})
