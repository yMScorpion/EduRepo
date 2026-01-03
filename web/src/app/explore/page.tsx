import { prisma } from "@/lib/db";
import Link from "next/link";
import { Suspense } from "react";

export const revalidate = 300

async function fetchPage(page: number, pageSize: number = 20) {
  const skip = (page - 1) * pageSize;
  const [items, total] = await Promise.all([
    prisma.repository.findMany({
      where: { visibility: "PUBLIC" },
      orderBy: { createdAt: "desc" },
      skip,
      take: pageSize,
      include: {
        authors: { select: { name: true } },
        versions: { select: { tag: true, createdAt: true }, orderBy: { createdAt: "desc" }, take: 1 },
      },
    }),
    prisma.repository.count({ where: { visibility: "PUBLIC" } }),
  ]);
  return { items, total, pages: Math.ceil(total / pageSize) };
}

export default async function ExplorePage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const page = Number((await searchParams).page || 1);
  const { items, pages } = await fetchPage(page);

  return (
    <main className="max-w-6xl mx-auto px-4 py-8">
      <h1 className="text-2xl font-bold mb-6">Explorar repositórios</h1>

      <Suspense fallback={<div className="animate-pulse">Carregando...</div>}>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {items.map((r) => (
            <Link key={r.id} href={`/repo/${r.id}`} className="block p-4 rounded-lg border hover:shadow transition">
              <div className="flex items-start justify-between mb-2">
                <h3 className="font-semibold text-zinc-800">{r.title}</h3>
                <span className="text-xs text-zinc-500">{r.year}</span>
              </div>
              <p className="text-sm text-zinc-600 line-clamp-2 mb-2">{r.abstract}</p>
              <div className="flex items-center justify-between text-xs text-zinc-500">
                <span>{r.authors.map((a) => a.name).join(", ")}</span>
                {r.versions[0] && <span>v{r.versions[0].tag}</span>}
              </div>
            </Link>
          ))}
        </div>
      </Suspense>

      {pages > 1 && (
        <div className="flex items-center justify-center gap-2 mt-8">
          {Array.from({ length: pages }, (_, i) => (
            <Link
              key={i + 1}
              href={`/explore?page=${i + 1}`}
              className={`px-3 py-1 rounded border ${page === i + 1 ? "bg-zinc-800 text-white" : "hover:bg-zinc-100"}`}
            >
              {i + 1}
            </Link>
          ))}
        </div>
      )}
    </main>
  );
}
