import { prisma } from "@/lib/db";
import bcrypt from "bcrypt";

export async function registerUser(email: string, password: string, name: string) {
  const exists = await prisma.user.findUnique({ where: { email } });
  if (exists) return { ok: false, error: "email_in_use" };
  const hash = await bcrypt.hash(password, 11);
  const user = await prisma.user.create({ data: { email, passwordHash: hash } });
  await prisma.profile.create({ data: { userId: user.id, name } });
  return { ok: true, userId: user.id };
}
