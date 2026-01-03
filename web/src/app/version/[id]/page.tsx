import { prisma } from "@/lib/db";
import Link from "next/link";
import { notFound } from "next/navigation";

export const revalidate = 300

export default async function VersionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const version = await prisma.version.findUnique({
    where: { id: Number(id) },
    include: {
      repository: true,
      files: { orderBy: { type: "asc", filename: "asc" } },
    },
  });

  if (!version || version.repository.visibility !== "PUBLIC") notFound();

  const main = version.files.filter((f) => f.type === "main");
  const supp = version.files.filter((f) => f.type === "supplementary");

  return (
    <main className="max-w-4xl mx-auto px-4 py-8">
      <div className="mb-4">
        <Link href={`/repo/${version.repositoryId}`} className="text-sm text-blue-600 hover:underline">← Voltar ao repositório</Link>
      </div>

      <div className="mb-6">
        <h1 className="text-3xl font-bold mb-2">{version.repository.title}</h1>
        <div className="flex items-center gap-3 text-sm text-zinc-600">
          <span>v{version.tag}</span>
          <span>•</span>
          <span>{new Date(version.createdAt).toLocaleDateString("pt-BR")}</span>
        </div>
        {version.label && <p className="mt-2 text-zinc-700">{version.label}</p>}
        {version.notes && <p className="mt-2 text-zinc-600">{version.notes}</p>}
      </div>

      <div className="space-y-6">
        {main.length > 0 && (
          <div>
            <h2 className="font-semibold mb-2">Arquivos principais</h2>
            <ul className="divide-y border rounded">
              {main.map((f) => (
                <li key={f.id} className="p-3 flex items-center justify-between">
                  <div>
                    <p className="font-medium">{f.filename}</p>
                    <p className="text-xs text-zinc-500">{(f.sizeBytes / 1024 / 1024).toFixed(2)} MB</p>
                  </div>
                  <Link href={`/api/files/${f.id}/download`} className="text-sm text-blue-600 hover:underline">Baixar</Link>
                </li>
              ))}
            </ul>
          </div>
        )}

        {supp.length > 0 && (
          <div>
            <h2 className="font-semibold mb-2">Arquivos suplementares</h2>
            <ul className="divide-y border rounded">
              {supp.map((f) => (
                <li key={f.id} className="p-3 flex items-center justify-between">
                  <div>
                    <p className="font-medium">{f.filename}</p>
                    <p className="text-xs text-zinc-500">{(f.sizeBytes / 1024 / 1024).toFixed(2)} MB</p>
                  </div>
                  <Link href={`/api/files/${f.id}/download`} className="text-sm text-blue-600 hover:underline">Baixar</Link>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </main>
  );
}
