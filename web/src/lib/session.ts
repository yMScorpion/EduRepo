import { cookies } from "next/headers";
import { prisma } from "@/lib/db";
import crypto from "crypto";

export const COOKIE_NAME = "edurepo_session";
const SECRET = process.env.SESSION_SECRET || "";

function ttlDays() {
  const d = Number(process.env.SESSION_TTL_DAYS || "7")
  return d > 0 ? d : 7
}

export function cookieOptions(maxAgeDays = ttlDays()) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: maxAgeDays * 24 * 60 * 60,
  };
}

export async function createSession(userId: number) {
  const token = crypto.randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + ttlDays() * 24 * 60 * 60 * 1000);
  await prisma.session.create({ data: { userId, token, expiresAt } });
  return { token, expiresAt };
}

export async function destroySession(token?: string) {
  if (!token) return;
  await prisma.session.deleteMany({ where: { token } });
}

export async function setSessionCookie(token: string) {
  const store = await cookies();
  store.set(COOKIE_NAME, token, cookieOptions());
}

export async function clearSessionCookie() {
  const store = await cookies();
  store.delete(COOKIE_NAME);
}

function hmacWith(secret: string, input: string) {
  return crypto.createHmac("sha256", secret).update(input).digest("hex")
}

function secrets() {
  const cur = String(process.env.SESSION_SECRET_CURRENT || SECRET || "")
  const prev = String(process.env.SESSION_SECRET_PREVIOUS || "")
  return [cur, prev].filter(Boolean)
}

export async function generateCsrfToken() {
  const store = await cookies()
  const token = store.get(COOKIE_NAME)?.value || ""
  const [cur] = secrets()
  if (!token || !cur) return ""
  return hmacWith(cur, token)
}

export async function validateCsrf(req: Request) {
  const csrf = req.headers.get("x-csrf-token") || ""
  const store = await cookies()
  const token = store.get(COOKIE_NAME)?.value || ""
  const [cur, prev] = secrets()
  if (!token || !cur) return true
  return csrf === hmacWith(cur, token) || (!!prev && csrf === hmacWith(prev, token))
}
