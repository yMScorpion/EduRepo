import { prisma } from "@/lib/db"

export type CreateRepoInput = {
  ownerId: number
  title: string
  abstract?: string
  keywords?: string[]
  institution?: string
  docType?: string
  year?: number
  visibility?: "PUBLIC" | "PRIVATE"
}

export async function createRepository(data: CreateRepoInput) {
  return prisma.repository.create({ data: { ...data, visibility: data.visibility || "PUBLIC", keywords: data.keywords || [] } })
}

export async function getRepository(id: number) {
  return prisma.repository.findUnique({ where: { id }, include: { authors: true, advisor: true, collaborators: true, versions: true } })
}

export async function updateRepository(id: number, data: Partial<CreateRepoInput>) {
  return prisma.repository.update({ where: { id }, data })
}

export async function listUserRepositories(userId: number, take = 20, skip = 0) {
  const where = { ownerId: userId }
  const [items, total] = await Promise.all([
    prisma.repository.findMany({ where, orderBy: { createdAt: "desc" }, take, skip }),
    prisma.repository.count({ where }),
  ])
  return { items, total }
}

export async function addCollaborator(repositoryId: number, userId: number, role: "maintainer" | "contributor" | "viewer") {
  return prisma.collaborator.create({ data: { repositoryId, userId, role } })
}

export async function removeCollaborator(repositoryId: number, userId: number) {
  return prisma.collaborator.deleteMany({ where: { repositoryId, userId } })
}
