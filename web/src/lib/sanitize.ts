export function sanitizeString(s: string, maxLen = 1000) {
  const trimmed = s.trim()
  const safe = trimmed.replace(/[\u0000-\u001F\u007F]/g, "")
  return safe.slice(0, maxLen)
}
