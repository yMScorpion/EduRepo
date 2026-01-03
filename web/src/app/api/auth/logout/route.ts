import { NextRequest } from "next/server";
import { destroySession, clearSessionCookie, COOKIE_NAME, validateCsrf } from "@/lib/session";
import { audit } from "@/lib/audit";
import { jsonOk, jsonError, withMetrics } from "@/lib/api";

async function handler(req: NextRequest) {
  const okCsrf = await validateCsrf(req as any)
  if (!okCsrf) return jsonError("forbidden")
  const token = req.cookies.get(COOKIE_NAME)?.value;
  await destroySession(token);
  await clearSessionCookie();
  await audit({ action: "logout", meta: { hadToken: !!token } })
  return jsonOk();
}

export const POST = withMetrics("/api/auth/logout", handler)
