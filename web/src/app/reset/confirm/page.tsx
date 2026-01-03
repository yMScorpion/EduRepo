"use client";
import { useState, useEffect } from "react";
import { useSearchParams } from "next/navigation";

export default function ResetConfirmPage() {
  const params = useSearchParams();
  const [token, setToken] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    const t = params.get("token") || "";
    setToken(t);
  }, [params]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    const res = await fetch("/api/auth/reset/confirm", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token, newPassword }),
    });
    const data = await res.json();
    setMsg(data.ok ? "Senha atualizada" : "Token inválido/expirado");
  }

  return (
    <div className="mx-auto max-w-md p-6">
      <h1 className="text-2xl font-semibold mb-4">Definir nova senha</h1>
      <form onSubmit={onSubmit} className="space-y-3">
        <input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="Nova senha (mín. 8)" className="w-full border rounded px-3 py-2" minLength={8} required />
        <button type="submit" className="w-full bg-black text-white rounded px-3 py-2">Atualizar</button>
      </form>
      {msg && <p className="mt-3 text-sm">{msg}</p>}
    </div>
  );
}

