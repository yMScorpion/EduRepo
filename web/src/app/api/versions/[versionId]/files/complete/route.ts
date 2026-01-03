import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { COOKIE_NAME, validateCsrf } from "@/lib/session";
import { DefaultCache } from "@/lib/adapters";
import { withMetrics, jsonError, parseJson } from "@/lib/api";
import { once } from "@/lib/cache";
import { audit } from "@/lib/audit";
import { scanStorageObject } from "@/lib/clamav"
import { S3Client, HeadObjectCommand } from "@aws-sdk/client-s3"
import { incLabeled } from "@/lib/metrics"

function unauthorized() {
  return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
}

async function getUserId(req: NextRequest) {
  const token = req.cookies.get(COOKIE_NAME)?.value;
  if (!token) return null;
  const session = await prisma.session.findUnique({ where: { token } });
  return session?.userId ?? null;
}

const schema = z.object({ filename: z.string().min(1), checksum: z.string().optional(), sizeBytes: z.number().int().min(1), type: z.enum(["main", "supplementary"]), storagePath: z.string().min(1) });

async function handler(req: NextRequest, { params }: { params: Promise<{ versionId: string }> }) {
  const { versionId: raw } = await params;
  const userId = await getUserId(req);
  if (!userId) return unauthorized();
  const versionId = Number(raw);
  const version = await prisma.version.findUnique({ where: { id: versionId }, include: { repository: true } });
  if (!version) return NextResponse.json({ ok: false, error: "not_found" }, { status: 404 });
  const repoId = version.repositoryId;
  const isOwner = version.repository.ownerId === userId;
  const isMaintainerOrContributor = !!(await prisma.collaborator.findFirst({ where: { repositoryId: repoId, userId, role: { in: ["maintainer", "contributor"] } } }));
  if (!isOwner && !isMaintainerOrContributor) return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
  const okCsrf = await validateCsrf(req as any)
  if (!okCsrf) return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 })
  const parsed = await parseJson(req as any, schema)
  if (!parsed.ok) return parsed.error
  const d = parsed.data
  const s = (x?: string) => (x ? x.replace(/[<>]/g, "").trim() : x)
  const { filename, checksum, sizeBytes, type, storagePath } = { filename: s(d.filename)!, checksum: s(d.checksum), sizeBytes: d.sizeBytes, type: d.type, storagePath: s(d.storagePath)! }
  if (storagePath.includes("..") || storagePath.includes("\\") || storagePath.length > 512 || storagePath.trim().length === 0) return jsonError("bad_request","invalid_storage_path")
  const token = req.headers.get("x-edurepo-upload-token") || ""
  try {
    const intent = await (prisma as any).uploadIntent.findUnique({ where: { storagePath } })
    if (!intent || intent.token !== token || intent.expiresAt <= new Date() || intent.actorId !== userId) return NextResponse.json({ ok: false, error: "invalid_upload_intent" }, { status: 400 })
  } catch {}
  // HEAD no objeto para validar tamanho e MIME
  try {
    const endpoint = process.env.B2_ENDPOINT || "https://s3.backblazeb2.com"
    const region = process.env.B2_REGION || "us-west-000"
    const bucket = process.env.B2_BUCKET_NAME || process.env.B2_BUCKET
    const keyId = process.env.B2_KEY_ID
    const appKey = process.env.B2_APPLICATION_KEY
    if (bucket && keyId && appKey) {
      const client = new S3Client({ region, endpoint, credentials: { accessKeyId: String(keyId), secretAccessKey: String(appKey) }, forcePathStyle: true })
      const head = await client.send(new HeadObjectCommand({ Bucket: String(bucket), Key: storagePath }))
      const contentLen = Number(head.ContentLength || 0)
      const contentType = String(head.ContentType || "application/octet-stream")
      const allowed = new Set(["application/pdf","application/zip","text/plain","image/png","image/jpeg"])
      if (contentLen !== sizeBytes) return jsonError("bad_request","size_mismatch")
      if (!allowed.has(contentType)) return jsonError("bad_request","mime_not_allowed")
    }
  } catch {
    // Caso HEAD falhe, prosseguir mas marcar auditoria
    await audit({ actorId: userId, action: "file_head_failed", target: storagePath })
  }
  const idem = req.headers.get("idempotency-key") || ""
  const idemKey = idem ? `edurepo:idemp:file:${versionId}:${idem}` : ""
  if (idem) {
    const cached = DefaultCache.get<{ ok: true; file: any }>(idemKey)
    if (cached) return NextResponse.json(cached, { status: 201 })
    const rec = await (prisma as any).idempotencyRecord.findUnique({ where: { key: idemKey } })
    if (rec && rec.expiresAt > new Date()) {
      return NextResponse.json(rec.response as any, { status: rec.statusCode })
    }
  }
  if (idem) {
    const resp = await once(idemKey, 10 * 60 * 1000, async () => {
      const file = await prisma.file.create({ data: { versionId, type, filename, mimeType: "application/octet-stream", sizeBytes, storagePath, checksum } })
      await audit({ actorId: userId, action: "file_created", target: String(file.id), meta: { versionId, type, storagePath } })
      const scan = await scanStorageObject(storagePath)
      try { await (prisma as any).fileScan.create({ data: { fileId: file.id, status: scan.status, engine: scan.engine, details: scan.details } }) } catch {}
      if (scan.status === "infected") {
        try {
          await (prisma as any).file.update({ where: { id: file.id }, data: { suspended: true } })
          await audit({ actorId: userId, action: "file_infected", target: String(file.id), meta: { storagePath } })
          await audit({ actorId: userId, action: "file_suspended", target: String(file.id) })
        } catch {}
        incLabeled("file_review_required_total", { reason: "infected" })
      }
      return { ok: true as const, file }
    })
    try {
      await (prisma as any).idempotencyRecord.upsert({
        where: { key: idemKey },
        update: { response: resp as any, statusCode: 201, expiresAt: new Date(Date.now() + 10 * 60 * 1000) },
        create: { key: idemKey, route: "/api/versions/[versionId]/files/complete", userId, response: resp as any, statusCode: 201, expiresAt: new Date(Date.now() + 10 * 60 * 1000) },
      })
    } catch {}
    return NextResponse.json(resp, { status: 201 })
  }
  const file = await prisma.file.create({ data: { versionId, type, filename, mimeType: "application/octet-stream", sizeBytes, storagePath, checksum } })
  await audit({ actorId: userId, action: "file_created", target: String(file.id), meta: { versionId, type, storagePath } })
  const scan = await scanStorageObject(storagePath)
  try { await (prisma as any).fileScan.create({ data: { fileId: file.id, status: scan.status, engine: scan.engine, details: scan.details } }) } catch {}
  if (scan.status === "infected") {
    try {
      await (prisma as any).file.update({ where: { id: file.id }, data: { suspended: true } })
      await audit({ actorId: userId, action: "file_infected", target: String(file.id), meta: { storagePath } })
      await audit({ actorId: userId, action: "file_suspended", target: String(file.id) })
    } catch {}
    incLabeled("file_review_required_total", { reason: "infected" })
  }
  const resp = { ok: true as const, file }
  return NextResponse.json(resp, { status: 201 })
}

export const POST = withMetrics("/api/versions/[versionId]/files/complete", handler)
