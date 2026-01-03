import { prisma } from "@/lib/db"

export type SearchFilters = {
  visibility?: "PUBLIC" | "PRIVATE"
  yearFrom?: number
  yearTo?: number
  institution?: string
}

export async function searchRepositories(query: string, filters: SearchFilters = {}, limit = 20, offset = 0) {
  const where: any = {
    AND: [],
    OR: [
      { title: { contains: query, mode: "insensitive" } },
      { abstract: { contains: query, mode: "insensitive" } },
      { institution: { contains: query, mode: "insensitive" } },
    ],
  }
  if (filters.visibility) where.AND.push({ visibility: filters.visibility })
  if (filters.institution) where.AND.push({ institution: { contains: filters.institution, mode: "insensitive" } })
  if (filters.yearFrom) where.AND.push({ year: { gte: filters.yearFrom } })
  if (filters.yearTo) where.AND.push({ year: { lte: filters.yearTo } })
  const [items, total] = await Promise.all([
    prisma.repository.findMany({ where, take: limit, skip: offset, orderBy: { createdAt: "desc" } }),
    prisma.repository.count({ where }),
  ])
  return { items, total }
}
