import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { COOKIE_NAME, validateCsrf } from "@/lib/session";
import { computeStoragePath } from "@/lib/storage";
import { audit } from "@/lib/audit";
import { DefaultStorage } from "@/lib/adapters";
import crypto from "crypto"
import { jsonError, jsonOk, parseJson, withMetrics } from "@/lib/api";
import { allowActor } from "@/lib/rate";
import { startSpan } from "@/lib/otel";

function unauthorized() {
  return jsonError("unauthorized");
}

async function getUserId(req: NextRequest) {
  const token = req.cookies.get(COOKIE_NAME)?.value;
  if (!token) return null;
  const session = await prisma.session.findUnique({ where: { token } });
  return session?.userId ?? null;
}

const schema = z.object({ filename: z.string().min(1), mimeType: z.string().min(1), type: z.enum(["main", "supplementary"]) });
const allowedMime = new Set(["application/pdf","application/zip","text/plain","image/png","image/jpeg"])

async function handler(req: NextRequest, { params }: { params: Promise<{ versionId: string }> }) {
  const span = startSpan("api.files.presign")
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local"
  const { versionId: raw } = await params;
  const userId = await getUserId(req);
  if (!(await allowActor(ip, userId, "presign", 20, 60 * 1000))) return jsonError("rate_limited")
  if (!userId) return unauthorized();
  const versionId = Number(raw);
  const version = await prisma.version.findUnique({ where: { id: versionId }, include: { repository: true } });
  if (!version) return jsonError("not_found")
  const repoId = version.repositoryId;
  const isOwner = version.repository.ownerId === userId;
  const isMaintainerOrContributor = !!(await prisma.collaborator.findFirst({ where: { repositoryId: repoId, userId, role: { in: ["maintainer", "contributor"] } } }));
  if (!isOwner && !isMaintainerOrContributor) return jsonError("forbidden")
  const okCsrf = await validateCsrf(req as any)
  if (!okCsrf) return jsonError("forbidden")
  const parsed = await parseJson(req, schema)
  if (!parsed.ok) return parsed.error
  const s = (x?: string) => (x ? x.replace(/[<>]/g, "").trim() : x)
  const filename = s(parsed.data.filename)!
  const mimeType = parsed.data.mimeType
  const type = parsed.data.type
  if (filename.includes("/") || filename.includes("\\") || filename.length > 255) return jsonError("bad_request","invalid_filename")
  if (!allowedMime.has(mimeType)) return jsonError("bad_request","mime_not_allowed")
  const storagePath = computeStoragePath(type, repoId, version.tag, filename);
  const signed = await DefaultStorage.presignUpload(storagePath, mimeType)
  const token = crypto.randomBytes(16).toString("hex")
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000)
  await (prisma as any).uploadIntent.upsert({ where: { storagePath }, update: { mimeType, sizeBytes: 0, actorId: userId, token, expiresAt }, create: { storagePath, mimeType, sizeBytes: 0, actorId: userId, token, expiresAt } })
  signed.headers["x-edurepo-upload-token"] = token
  await audit({ actorId: userId, action: "file_presign", target: storagePath, meta: { versionId, type } })
  span.end({ repoId, versionId, type, filename })
  return jsonOk({ ok: true, storagePath, signed })
}

export const POST = withMetrics("/api/versions/[versionId]/files/presign", handler)
