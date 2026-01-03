import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { DefaultCache } from "@/lib/adapters";
import { startSpan } from "@/lib/otel";
import { inc } from "@/lib/metrics";
import { withMetrics } from "@/lib/api";

async function handler(req: NextRequest) {
  const span = startSpan("api.search")
  const { searchParams } = new URL(req.url);
  const q = searchParams.get("q") || "";
  const author = searchParams.get("author") || "";
  const keyword = searchParams.get("keyword") || "";
  const institution = searchParams.get("institution") || "";
  const docType = searchParams.get("docType") || "";
  const year = searchParams.get("year");
  const page = Number(searchParams.get("page") || 1);
  const pageSize = Math.min(Number(searchParams.get("pageSize") || 10), 50);

  const cacheKey = `edurepo:search:${q}:${author}:${keyword}:${institution}:${docType}:${year}:${page}:${pageSize}`
  const cached = DefaultCache.get<Record<string, unknown>>(cacheKey)
  if (cached) {
    inc("search_cache_hits")
    span.end({ cache_hit: true })
    return NextResponse.json(cached)
  }
  inc("search_cache_miss")

  const where: any = { visibility: "PUBLIC" };

  const or: any[] = [];
  if (q) {
    or.push({ title: { contains: q, mode: "insensitive" } });
    or.push({ abstract: { contains: q, mode: "insensitive" } });
  }
  if (keyword) {
    where.keywords = { has: keyword };
  }
  if (institution) where.institution = { contains: institution, mode: "insensitive" };
  if (docType) where.docType = { contains: docType, mode: "insensitive" };
  if (year) where.year = Number(year);
  if (author) {
    where.authors = { some: { name: { contains: author, mode: "insensitive" } } };
  }

  const skip = (page - 1) * pageSize;
  const [items, total] = await Promise.all([
    prisma.repository.findMany({ where: or.length ? { AND: [where, { OR: or }] } : where, orderBy: { createdAt: "desc" }, skip, take: pageSize }),
    prisma.repository.count({ where: or.length ? { AND: [where, { OR: or }] } : where }),
  ]);

  const resp = { ok: true, page, pageSize, total, items }
  DefaultCache.set(cacheKey, resp, 5 * 60 * 1000)
  inc("search_requests_total")
  span.end({ cache_hit: false, total })
  return NextResponse.json(resp)
}

export const GET = withMetrics("/api/search", handler)
