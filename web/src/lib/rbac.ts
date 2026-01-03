import { prisma } from "@/lib/db"

export async function canViewRepository(userId: number | undefined, repoId: number) {
  const repo = await prisma.repository.findUnique({ where: { id: repoId }, select: { ownerId: true, visibility: true } })
  if (!repo) return false
  if (repo.visibility === "PUBLIC") return true
  if (!userId) return false
  if (repo.ownerId === userId) return true
  const collab = await prisma.collaborator.findFirst({ where: { repositoryId: repoId, userId } })
  return !!collab
}

export async function canEditRepository(userId: number, repoId: number) {
  const repo = await prisma.repository.findUnique({ where: { id: repoId }, select: { ownerId: true } })
  if (!repo) return false
  if (repo.ownerId === userId) return true
  const collab = await prisma.collaborator.findFirst({ where: { repositoryId: repoId, userId } })
  if (!collab) return false
  return collab.role === "maintainer" || collab.role === "contributor"
}
