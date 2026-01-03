export type StorageAdapter = {
  presignUpload: (path: string, contentType: string) => Promise<{ url: string; method: string; headers: Record<string, string> }>
  presignDownload: (path: string) => Promise<string>
}

export type CacheAdapter = {
  set: <T>(key: string, value: T, ttlMs: number) => void
  get: <T>(key: string) => T | undefined
  del: (key: string) => void
}

export type MailAdapter = {
  sendPasswordResetEmail: (email: string, token: string) => Promise<boolean>
}

export type LoggerAdapter = {
  debug: (msg: string, meta?: Record<string, unknown>) => void
  info: (msg: string, meta?: Record<string, unknown>) => void
  warn: (msg: string, meta?: Record<string, unknown>) => void
  error: (msg: string, meta?: Record<string, unknown>) => void
}

import * as memoryCache from "@/lib/cache"
import * as storageFns from "@/lib/storage"
import { sendPasswordResetEmail } from "@/lib/mail"
import { logger } from "@/lib/logger"

export const DefaultStorage: StorageAdapter = {
  presignUpload: storageFns.presignUpload,
  presignDownload: storageFns.presignDownload,
}

export const DefaultCache: CacheAdapter = {
  set: memoryCache.set,
  get: memoryCache.get,
  del: memoryCache.del,
}

export const DefaultMail: MailAdapter = {
  sendPasswordResetEmail,
}

export const DefaultLogger: LoggerAdapter = logger
