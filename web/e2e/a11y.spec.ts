import { test, expect } from "@playwright/test"

test("página de login tem semântica básica", async ({ page }) => {
  await page.goto("/login")
  const snapshot = await page.accessibility.snapshot()
  expect(snapshot?.name).toBeDefined()
})

test("explore acessível", async ({ page }) => {
  await page.goto("/explore")
  const snapshot = await page.accessibility.snapshot()
  expect(snapshot).toBeTruthy()
})

