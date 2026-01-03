import { prisma } from "@/lib/db"
import { cookies } from "next/headers"
import Link from "next/link"

export const dynamic = "force-dynamic"

async function fetchEvents() {
  const items = await (prisma as any).auditEvent.findMany({ orderBy: { createdAt: "desc" }, take: 100 })
  return items
}

export default async function AuditPage() {
  const store = await cookies()
  const token = store.get("edurepo_session")?.value
  if (!token) return <main style={{ padding: 24 }}><h1>Auditoria</h1><p>Não autorizado</p></main>
  const session = await prisma.session.findUnique({ where: { token } })
  if (!session) return <main style={{ padding: 24 }}><h1>Auditoria</h1><p>Não autorizado</p></main>
  const user = await prisma.user.findUnique({ where: { id: session.userId } })
  if (!user || user.role !== "ADMIN") return <main style={{ padding: 24 }}><h1>Auditoria</h1><p>Não autorizado</p></main>
  const events = await fetchEvents()
  return (
    <main style={{ padding: 24 }}>
      <h1>Auditoria</h1>
      <p>Eventos recentes</p>
      <table style={{ width: "100%", borderCollapse: "collapse" }}>
        <thead>
          <tr>
            <th>ID</th>
            <th>Quando</th>
            <th>Ator</th>
            <th>Ação</th>
            <th>Target</th>
          </tr>
        </thead>
        <tbody>
          {events.map((e: any) => (
            <tr key={e.id}>
              <td>{e.id}</td>
              <td>{new Date(e.createdAt).toLocaleString()}</td>
              <td>{e.actorId ?? "-"}</td>
              <td>{e.action}</td>
              <td>{e.target ?? "-"}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p style={{ marginTop: 12 }}>
        <Link href="/">Voltar</Link>
      </p>
    </main>
  )
}
