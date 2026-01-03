import { test, expect } from "vitest"
import { presignUpload, presignDownload } from "../storage"

test("presignUpload fallback quando B2 ausente", async () => {
  const prev = {
    keyId: process.env.B2_KEY_ID,
    appKey: process.env.B2_APPLICATION_KEY,
    bucket: process.env.B2_BUCKET_NAME,
    bucket2: process.env.B2_BUCKET,
    url: process.env.NEXT_PUBLIC_APP_URL,
  }
  delete process.env.B2_KEY_ID
  delete process.env.B2_APPLICATION_KEY
  delete process.env.B2_BUCKET_NAME
  delete process.env.B2_BUCKET
  process.env.NEXT_PUBLIC_APP_URL = "http://localhost:3000"
  const r = await presignUpload("p", "text/plain")
  expect(r.url.includes("/api/debug/env")).toBe(true)
  expect(r.method).toBe("PUT")
  process.env.B2_KEY_ID = prev.keyId
  process.env.B2_APPLICATION_KEY = prev.appKey
  process.env.B2_BUCKET_NAME = prev.bucket
  process.env.B2_BUCKET = prev.bucket2
  process.env.NEXT_PUBLIC_APP_URL = prev.url
})

test("presignDownload fallback quando B2 ausente", async () => {
  const prev = {
    keyId: process.env.B2_KEY_ID,
    appKey: process.env.B2_APPLICATION_KEY,
    bucket: process.env.B2_BUCKET_NAME,
    bucket2: process.env.B2_BUCKET,
    url: process.env.NEXT_PUBLIC_APP_URL,
  }
  delete process.env.B2_KEY_ID
  delete process.env.B2_APPLICATION_KEY
  delete process.env.B2_BUCKET_NAME
  delete process.env.B2_BUCKET
  process.env.NEXT_PUBLIC_APP_URL = "http://localhost:3000"
  const url = await presignDownload("p")
  expect(String(url).includes("/api/debug/env")).toBe(true)
  process.env.B2_KEY_ID = prev.keyId
  process.env.B2_APPLICATION_KEY = prev.appKey
  process.env.B2_BUCKET_NAME = prev.bucket
  process.env.B2_BUCKET = prev.bucket2
  process.env.NEXT_PUBLIC_APP_URL = prev.url
})
