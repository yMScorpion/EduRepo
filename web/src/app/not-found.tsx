import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex flex-col items-center justify-center min-h-[50vh] p-4">
      <h2 className="text-3xl font-bold mb-4">Página não encontrada</h2>
      <p className="text-zinc-600 mb-8">O recurso que você está procurando não existe ou foi movido.</p>
      <Link
        href="/"
        className="bg-zinc-800 text-white px-6 py-3 rounded hover:bg-zinc-700 transition"
      >
        Voltar para o início
      </Link>
    </div>
  );
}
