"use client";

import { useEffect } from "react";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="flex flex-col items-center justify-center min-h-[50vh] p-4">
      <h2 className="text-2xl font-bold mb-4">Algo deu errado!</h2>
      <p className="text-zinc-600 mb-6">Ocorreu um erro inesperado ao processar sua requisição.</p>
      <button
        onClick={reset}
        className="bg-zinc-800 text-white px-4 py-2 rounded hover:bg-zinc-700 transition"
      >
        Tentar novamente
      </button>
    </div>
  );
}
