import { prisma } from "@/lib/db"
import Link from "next/link"
import { cookies } from "next/headers"

export const dynamic = "force-dynamic"

async function fetchInfected() {
  const items = await (prisma as any).fileScan.findMany({ where: { status: "infected" }, orderBy: { scannedAt: "desc" }, take: 100, include: { file: { include: { version: { include: { repository: true } } } } } })
  const totalPending = await (prisma as any).file.count({ where: { suspended: true } })
  return { items, totalPending }
}

export default async function ModerationPage() {
  const store = await cookies()
  const token = store.get("edurepo_session")?.value
  if (!token) return <main style={{ padding: 24 }}><h1>Moderação</h1><p>Não autorizado</p></main>
  const session = await prisma.session.findUnique({ where: { token } })
  if (!session) return <main style={{ padding: 24 }}><h1>Moderação</h1><p>Não autorizado</p></main>
  const user = await prisma.user.findUnique({ where: { id: session.userId } })
  if (!user || user.role !== "ADMIN") return <main style={{ padding: 24 }}><h1>Moderação</h1><p>Não autorizado</p></main>
  const { items, totalPending } = await fetchInfected()
  return (
    <main style={{ padding: 24 }}>
      <h1>Moderação de Arquivos</h1>
      <p>Em suspensão aguardando revisão: <strong>{totalPending}</strong></p>
      <table style={{ width: "100%", borderCollapse: "collapse", marginTop: 12 }}>
        <thead>
          <tr>
            <th>ID</th>
            <th>Arquivo</th>
            <th>Repositório</th>
            <th>Version</th>
            <th>Status</th>
            <th>Quando</th>
          </tr>
        </thead>
        <tbody>
          {items.map((i: any) => (
            <tr key={i.id}>
              <td>{i.fileId}</td>
              <td>{i.file.filename}</td>
              <td><Link href={`/repo/${i.file.version.repositoryId}`}>{i.file.version.repository.title}</Link></td>
              <td>v{i.file.version.tag}</td>
              <td>{i.status}</td>
              <td>{new Date(i.scannedAt).toLocaleString()}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p style={{ marginTop: 12 }}>
        <Link href="/admin/audit">Ver auditoria</Link>
      </p>
    </main>
  )
}
