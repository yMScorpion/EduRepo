"use client";

import { useEffect, useState, Suspense } from "react";
import Link from "next/link";
import { useSearchParams, useRouter } from "next/navigation";

interface Repo {
  id: string;
  title: string;
  abstract: string;
  year: number;
  authors: { name: string }[];
  versions: { tag: string; createdAt: string }[];
}

export default function SearchPage() {
  return (
    <Suspense fallback={<div className="max-w-6xl mx-auto px-4 py-8">Carregando...</div>}>
      <Search />
    </Suspense>
  );
}

function Search() {
  const router = useRouter();
  const params = useSearchParams();
  const [q, setQ] = useState(params.get("q") || "");
  const [author, setAuthor] = useState(params.get("author") || "");
  const [keyword, setKeyword] = useState(params.get("keyword") || "");
  const [institution, setInstitution] = useState(params.get("institution") || "");
  const [docType, setDocType] = useState(params.get("docType") || "");
  const [year, setYear] = useState(params.get("year") || "");
  const [page, setPage] = useState(Number(params.get("page") || 1));
  const [results, setResults] = useState<Repo[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);

  const pageSize = 20;
  const pages = Math.ceil(total / pageSize);

  useEffect(() => {
    const search = new URLSearchParams({ q, author, keyword, institution, docType, year, page: String(page) });
    setLoading(true);
    fetch(`/api/search?${search.toString()}`)
      .then((r) => r.json())
      .then((j) => {
        setResults(j.items);
        setTotal(j.total);
        setLoading(false);
      });
  }, [q, author, keyword, institution, docType, year, page]);

  const apply = () => {
    const next = new URLSearchParams({ q, author, keyword, institution, docType, year, page: "1" });
    router.push(`/search?${next.toString()}`);
    setPage(1);
  };

  return (
    <main className="max-w-6xl mx-auto px-4 py-8">
      <h1 className="text-2xl font-bold mb-6">Busca</h1>

      <div className="grid md:grid-cols-4 gap-4 mb-6">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Título ou resumo" className="border rounded px-3 py-2" />
        <input value={author} onChange={(e) => setAuthor(e.target.value)} placeholder="Autor" className="border rounded px-3 py-2" />
        <input value={keyword} onChange={(e) => setKeyword(e.target.value)} placeholder="Palavra-chave" className="border rounded px-3 py-2" />
        <input value={institution} onChange={(e) => setInstitution(e.target.value)} placeholder="Instituição" className="border rounded px-3 py-2" />
        <input value={docType} onChange={(e) => setDocType(e.target.value)} placeholder="Tipo (tese, artigo...)" className="border rounded px-3 py-2" />
        <input value={year} onChange={(e) => setYear(e.target.value)} placeholder="Ano" className="border rounded px-3 py-2" />
        <button onClick={apply} className="md:col-span-2 bg-zinc-800 text-white rounded px-4 py-2 hover:bg-zinc-700">Buscar</button>
      </div>

      {loading && <div className="animate-pulse">Carregando...</div>}

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {results.map((r) => (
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

      {pages > 1 && (
        <div className="flex items-center justify-center gap-2 mt-8">
          {Array.from({ length: pages }, (_, i) => (
            <button
              key={i + 1}
              onClick={() => setPage(i + 1)}
              className={`px-3 py-1 rounded border ${page === i + 1 ? "bg-zinc-800 text-white" : "hover:bg-zinc-100"}`}
            >
              {i + 1}
            </button>
          ))}
        </div>
      )}
    </main>
  );
}