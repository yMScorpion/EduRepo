import { prisma } from "@/lib/db";
import Link from "next/link";

export default async function Home() {
  const repos = await prisma.repository.findMany({
    where: { visibility: "PUBLIC" },
    orderBy: { createdAt: "desc" },
    take: 12,
    include: {
      authors: { select: { name: true } },
      versions: { select: { tag: true, createdAt: true }, orderBy: { createdAt: "desc" }, take: 1 },
    },
  });

  return (
    <main className="max-w-6xl mx-auto px-4 py-8">
      <section className="mb-10">
        <h1 className="text-3xl font-bold mb-2">EduRepo</h1>
        <p className="text-zinc-600">Repositório acadêmico colaborativo para compartilhamento de materiais educacionais.</p>
      </section>

      <section>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-semibold">Repositórios públicos recentes</h2>
          <Link href="/explore" className="text-sm text-blue-600 hover:underline">Ver todos</Link>
        </div>

        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {repos.map((r) => (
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
      </section>
    </main>
  );
}