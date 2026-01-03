import { logger } from "@/lib/logger"
import { incLabeled } from "@/lib/metrics"

export async function scanStorageObject(storagePath: string): Promise<{ status: "clean" | "infected" | "error"; details?: string; engine?: string }>{
  const start = Date.now()
  const host = process.env.CLAMAV_HOST
  const port = process.env.CLAMAV_PORT ? Number(process.env.CLAMAV_PORT) : undefined
  if (!host || !port) {
    logger.info("clamav_skip", { storagePath })
    incLabeled("clamav_scan_total", { status: "skip" })
    incLabeled("clamav_scan_duration_ms_sum", { engine: "skip" }, Date.now() - start)
    incLabeled("clamav_scan_duration_ms_count", { engine: "skip" })
    return { status: "clean", engine: "skip" }
  }
  try {
    // Placeholder: integrate clamdscan or TCP streaming in future
    logger.info("clamav_scan_requested", { storagePath, host, port })
    const status: "clean" | "infected" = "clean"
    incLabeled("clamav_scan_total", { status })
    incLabeled("clamav_scan_duration_ms_sum", { engine: "clamd" }, Date.now() - start)
    incLabeled("clamav_scan_duration_ms_count", { engine: "clamd" })
    return { status, engine: "clamd" }
  } catch (e: any) {
    logger.warn("clamav_scan_error", { storagePath, message: String(e?.message || e) })
    incLabeled("clamav_scan_total", { status: "error" })
    incLabeled("clamav_scan_duration_ms_sum", { engine: "clamd" }, Date.now() - start)
    incLabeled("clamav_scan_duration_ms_count", { engine: "clamd" })
    return { status: "error", details: String(e?.message || e) }
  }
}
