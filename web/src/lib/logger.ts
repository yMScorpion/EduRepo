type Level = "debug" | "info" | "warn" | "error"

function fmt(level: Level, msg: string, meta?: Record<string, unknown>) {
  const base: Record<string, unknown> = { ts: new Date().toISOString(), level, msg }
  const obj = meta ? { ...base, ...meta } : base
  try {
    return JSON.stringify(obj)
  } catch {
    return `${base.ts} ${level.toUpperCase()} ${msg}`
  }
}

export const logger = {
  debug(msg: string, meta?: Record<string, unknown>) {
    if (process.env.NODE_ENV !== "production") console.log(fmt("debug", msg, meta))
  },
  info(msg: string, meta?: Record<string, unknown>) {
    console.log(fmt("info", msg, meta))
  },
  warn(msg: string, meta?: Record<string, unknown>) {
    console.warn(fmt("warn", msg, meta))
  },
  error(msg: string, meta?: Record<string, unknown>) {
    console.error(fmt("error", msg, meta))
  },
}
