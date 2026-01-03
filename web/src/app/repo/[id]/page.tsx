import { prisma } from "@/lib/db";
import Link from "next/link";
import { notFound } from "next/navigation";

export const revalidate = 300

export default async function RepoPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const repo = await prisma.repository.findUnique({
    where: { id: Number(id) },
    include: {
      authors: true,
      versions: { orderBy: { createdAt: "desc" } },
      collaborators: { include: { user: true } },
    },
  });

  if (!repo || repo.visibility !== "PUBLIC") notFound();

  return (
    <main className="max-w-4xl mx-auto px-4 py-8">
      <div className="mb-6">
        <h1 className="text-3xl font-bold mb-2">{repo.title}</h1>
        <p className="text-zinc-600">{repo.abstract}</p>
      </div>

      <div className="grid md:grid-cols-2 gap-6 mb-6">
        <div>
          <h2 className="font-semibold mb-2">Detalhes</h2>
          <ul className="text-sm space-y-1 text-zinc-700">
            <li>Ano: {repo.year}</li>
            <li>Instituição: {repo.institution}</li>
            <li>Tipo: {repo.docType}</li>
            <li>Criado em: {new Date(repo.createdAt).toLocaleDateString("pt-BR")}</li>
          </ul>
        </div>
        <div>
          <h2 className="font-semibold mb-2">Autores</h2>
          <ul className="text-sm space-y-1 text-zinc-700">
            {repo.authors.map((a) => (
              <li key={a.id}>{a.name}</li>
            ))}
          </ul>
        </div>
      </div>

      <div className="mb-6">
        <h2 className="font-semibold mb-2">Palavras-chave</h2>
        <div className="flex flex-wrap gap-2">
          {repo.keywords.map((k) => (
            <Link key={k} href={`/search?keyword=${encodeURIComponent(k)}`} className="text-xs bg-zinc-100 px-2 py-1 rounded hover:bg-zinc-200">
              {k}
            </Link>
          ))}
        </div>
      </div>

      <div>
        <h2 className="font-semibold mb-2">Versões</h2>
        <div className="space-y-2">
          {repo.versions.map((v) => (
            <Link key={v.id} href={`/version/${v.id}`} className="block p-3 rounded border hover:shadow transition">
              <div className="flex items-center justify-between">
                <span className="font-medium">v{v.tag}</span>
                <span className="text-xs text-zinc-500">{new Date(v.createdAt).toLocaleDateString("pt-BR")}</span>
              </div>
              {v.label && <p className="text-sm text-zinc-600 mt-1">{v.label}</p>}
            </Link>
          ))}
        </div>
      </div>
    </main>
  );
}
