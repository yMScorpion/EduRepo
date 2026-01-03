import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import bcrypt from "bcrypt";
import { parseJson, jsonOk, jsonError, withMetrics } from "@/lib/api";
import { validateCsrf } from "@/lib/session";

const schema = z.object({ token: z.string().min(10), newPassword: z.string().min(8) });

async function handler(req: NextRequest) {
  const okCsrf = await validateCsrf(req)
  if (!okCsrf) return jsonError("forbidden")
  const parsed = await parseJson(req, schema)
  if (!parsed.ok) return parsed.error
  const { token, newPassword } = parsed.data

  const record = await prisma.passwordResetToken.findUnique({ where: { token } });
  if (!record) return jsonError("bad_request", "invalid_token")
  if (record.consumedAt) return jsonError("bad_request", "token_consumed")
  if (record.expiresAt < new Date()) return jsonError("bad_request", "token_expired")

  const hash = await bcrypt.hash(newPassword, 11);
  await prisma.user.update({ where: { id: record.userId }, data: { passwordHash: hash } });
  await prisma.passwordResetToken.update({ where: { id: record.id }, data: { consumedAt: new Date() } });

  return jsonOk();
}

export const POST = withMetrics("/api/auth/reset/confirm", handler)
