import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import bcrypt from "bcrypt";
import { createSession, setSessionCookie } from "@/lib/session";
import { allow } from "@/lib/rate";
import { jsonOk, jsonError, parseJson, withMetrics } from "@/lib/api";
import { logger } from "@/lib/logger";

const schema = z.object({ email: z.string().email(), password: z.string().min(8) });

async function handler(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (!(await allow(ip, "login", 10, 10 * 60 * 1000))) return jsonError("rate_limited");
  const parsed = await parseJson(req, schema);
  if (!parsed.ok) return parsed.error;
  const { email, password } = parsed.data;
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) return jsonError("invalid_credentials");
  const ok = await bcrypt.compare(password, user.passwordHash);
  if (!ok) return jsonError("invalid_credentials");
  const { token } = await createSession(user.id);
  await setSessionCookie(token);
  logger.info("login_ok", { userId: user.id })
  return jsonOk();
}

export const POST = withMetrics("/api/auth/login", handler)
