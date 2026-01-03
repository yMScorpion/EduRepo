export function computeStoragePath(type: "main" | "supplementary", repoId: number, tag: string, filename: string) {
  const prefix = type === "main" ? "main" : "supp";
  return `${prefix}/${repoId}/${encodeURIComponent(tag)}/${filename}`;
}

import { S3Client, PutObjectCommand, GetObjectCommand } from "@aws-sdk/client-s3"
import { getSignedUrl } from "@aws-sdk/s3-request-presigner"
import { logger } from "@/lib/logger"
import { incLabeled } from "@/lib/metrics"

export async function presignUpload(storagePath: string, contentType: string) {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  const keyId = process.env.B2_KEY_ID;
  const appKey = process.env.B2_APPLICATION_KEY;
  const bucket = process.env.B2_BUCKET_NAME || process.env.B2_BUCKET;
  if (!keyId || !appKey || !bucket) {
    const url = `${appUrl}/api/debug/env`;
    return { url, method: "PUT", headers: { "Content-Type": contentType } };
  }
  const endpoint = process.env.B2_ENDPOINT || "https://s3.backblazeb2.com";
  const region = process.env.B2_REGION || "us-west-000";
  const client = new S3Client({
    region,
    endpoint,
    credentials: { accessKeyId: String(keyId), secretAccessKey: String(appKey) },
    forcePathStyle: true,
  });
  const cmd = new PutObjectCommand({ Bucket: String(bucket), Key: storagePath, ContentType: contentType, ServerSideEncryption: "AES256" });
  let url = ""
  for (let i = 0; i < 3; i++) {
    try {
      url = await getSignedUrl(client, cmd, { expiresIn: 300 })
      break
    } catch {}
    await new Promise(r => setTimeout(r, 200 * (i + 1)))
  }
  logger.info("storage_presign_upload", { bucket, key: storagePath })
  incLabeled("storage_presign_total", { op: "upload" })
  return { url, method: "PUT", headers: { "Content-Type": contentType } };
}

export async function presignDownload(storagePath: string) {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  const keyId = process.env.B2_KEY_ID;
  const appKey = process.env.B2_APPLICATION_KEY;
  const bucket = process.env.B2_BUCKET_NAME || process.env.B2_BUCKET;
  if (!keyId || !appKey || !bucket) {
    const url = `${appUrl}/api/debug/env`;
    return url;
  }
  const endpoint = process.env.B2_ENDPOINT || "https://s3.backblazeb2.com";
  const region = process.env.B2_REGION || "us-west-000";
  const client = new S3Client({
    region,
    endpoint,
    credentials: { accessKeyId: String(keyId), secretAccessKey: String(appKey) },
    forcePathStyle: true,
  });
  const cmd = new GetObjectCommand({ Bucket: String(bucket), Key: storagePath });
  let url = ""
  for (let i = 0; i < 3; i++) {
    try {
      url = await getSignedUrl(client, cmd, { expiresIn: 300 })
      break
    } catch {}
    await new Promise(r => setTimeout(r, 200 * (i + 1)))
  }
  logger.info("storage_presign_download", { bucket, key: storagePath })
  incLabeled("storage_presign_total", { op: "download" })
  return url;
}
