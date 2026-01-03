import { test, expect } from "vitest"
import { GET } from "./route"
import { NextRequest } from "next/server"

test("search route responds ok", async () => {
  const req = new NextRequest("http://localhost/api/search?q=test")
  const res = await GET(req)
  expect(res.status).toBe(200)
})
