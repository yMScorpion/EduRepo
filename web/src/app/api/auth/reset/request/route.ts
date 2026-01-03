import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { sendPasswordResetEmail } from "@/lib/mail";
import { DefaultCache } from "@/lib/adapters";
import crypto from "crypto";
import { allow } from "@/lib/rate";
import { parseJson, jsonOk, jsonError, withMetrics } from "@/lib/api";

const schema = z.object({ email: z.string().email() });

async function handler(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (!(await allow(ip, "reset", 10, 10 * 60 * 1000))) return jsonError("rate_limited");
  const parsed = await parseJson(req, schema)
  if (!parsed.ok) return parsed.error
  const { email } = parsed.data
  const idem = req.headers.get("idempotency-key") || ""
  const cacheKey = idem ? `edurepo:idemp:reset:${idem}` : ""
  if (idem) {
    const cached = DefaultCache.get<{ ok: true }>(cacheKey)
    if (cached) return jsonOk()
  }
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) return jsonOk();

  const token = crypto.randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + 30 * 60 * 1000);

  await prisma.passwordResetToken.create({ data: { userId: user.id, token, expiresAt } });
  await sendPasswordResetEmail(email, token);
  if (idem) DefaultCache.set(cacheKey, { ok: true }, 10 * 60 * 1000)

  return jsonOk();
}

export const POST = withMetrics("/api/auth/reset/request", handler)
