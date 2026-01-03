import { prisma } from "@/lib/db"
import bcrypt from "bcrypt"

export async function getUserByEmail(email: string) {
  return prisma.user.findUnique({ where: { email } })
}

export async function createUserWithProfile(email: string, password: string, name: string) {
  const exists = await prisma.user.findUnique({ where: { email } })
  if (exists) return { ok: false as const, error: "email_in_use" }
  const hash = await bcrypt.hash(password, 11)
  const user = await prisma.user.create({ data: { email, passwordHash: hash } })
  await prisma.profile.create({ data: { userId: user.id, name } })
  return { ok: true as const, userId: user.id }
}

export async function verifyPassword(userId: number, password: string) {
  const user = await prisma.user.findUnique({ where: { id: userId } })
  if (!user) return false
  return bcrypt.compare(password, user.passwordHash)
}
