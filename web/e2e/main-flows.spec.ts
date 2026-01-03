import { test, expect } from "@playwright/test"
import crypto from "crypto"

function computeCsrf(token: string) {
  const secret = process.env.SESSION_SECRET || ""
  if (!secret || !token) return ""
  return crypto.createHmac("sha256", secret).update(token).digest("hex")
}

async function getSessionToken(request: any) {
  const state = await request.storageState()
  const cookie = state.cookies.find((c: any) => c.name === "edurepo_session")
  return cookie?.value || ""
}

test("fluxo principal: registro, login, repo, versão e arquivo", async ({ request }) => {
  const email = `pw_${Date.now()}@example.com`
  const password = "Password123!"
  const name = "Playwright E2E"

  const regIdem = `pw-reg-${Date.now()}`
  const reg = await request.post("/api/auth/register", { data: { email, password, name }, headers: { "idempotency-key": regIdem } })
  expect(reg.ok()).toBeTruthy()
  const regJson = await reg.json()
  expect(regJson.ok).toBe(true)

  const login = await request.post("/api/auth/login", { data: { email, password } })
  expect(login.ok()).toBeTruthy()

  const token = await getSessionToken(request)
  expect(token).toBeTruthy()
  const csrf = computeCsrf(token)

  const repoBody = { title: "E2E Repo", visibility: "public" }
  const repoIdem = `pw-repo-${Date.now()}`
  const repoRes = await request.post("/api/repos", { data: repoBody, headers: { "x-csrf-token": csrf, "idempotency-key": repoIdem } })
  expect(repoRes.status()).toBe(201)
  const repoJson = await repoRes.json()
  expect(repoJson.ok).toBe(true)
  const repoId = repoJson.repository.id

  const verBody = { tag: "v1", label: "Initial", notes: "E2E" }
  const verIdem = `pw-ver-${Date.now()}`
  const verRes = await request.post(`/api/repos/${repoId}/versions`, { data: verBody, headers: { "x-csrf-token": csrf, "idempotency-key": verIdem } })
  expect(verRes.status()).toBe(201)
  const verJson = await verRes.json()
  expect(verJson.ok).toBe(true)
  const versionId = verJson.version.id

  const preBody = { filename: "doc.txt", mimeType: "text/plain", type: "main" }
  const preRes = await request.post(`/api/versions/${versionId}/files/presign`, { data: preBody })
  expect(preRes.ok()).toBeTruthy()
  const preJson = await preRes.json()
  expect(preJson.ok).toBe(true)
  const storagePath = preJson.storagePath

  const fileBody = { filename: "doc.txt", sizeBytes: 10, type: "main", storagePath }
  const fileIdem = `pw-file-${Date.now()}`
  const fileRes = await request.post(`/api/versions/${versionId}/files/complete`, { data: fileBody, headers: { "x-csrf-token": csrf, "idempotency-key": fileIdem } })
  expect(fileRes.status()).toBe(201)
  const fileJson = await fileRes.json()
  expect(fileJson.ok).toBe(true)

  const verGet = await request.get(`/api/versions/${versionId}`)
  expect(verGet.ok()).toBeTruthy()
  const verGetJson = await verGet.json()
  expect(verGetJson.ok).toBe(true)
  expect(Array.isArray(verGetJson.version.files)).toBeTruthy()
  expect(verGetJson.version.files.length).toBeGreaterThan(0)

  const repoGet = await request.get(`/api/repos/${repoId}`)
  expect(repoGet.ok()).toBeTruthy()
  const repoGetJson = await repoGet.json()
  expect(repoGetJson.ok).toBe(true)
  expect(repoGetJson.repository.visibility).toBe("PUBLIC")
})

