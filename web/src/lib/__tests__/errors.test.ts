import { toStatus } from "../errors"
import { test, expect } from "vitest"

test("error status mapping", () => {
  expect(toStatus("unauthorized")).toBe(401)
  expect(toStatus("internal_error")).toBe(500)
})
