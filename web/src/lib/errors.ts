export type AppErrorCode =
  | "email_in_use"
  | "invalid_credentials"
  | "unauthorized"
  | "forbidden"
  | "not_found"
  | "rate_limited"
  | "bad_request"
  | "conflict"
  | "internal_error"

export function toStatus(code: AppErrorCode): number {
  switch (code) {
    case "bad_request":
      return 400
    case "unauthorized":
      return 401
    case "forbidden":
      return 403
    case "not_found":
      return 404
    case "conflict":
      return 409
    case "rate_limited":
      return 429
    default:
      return 500
  }
}

export function errorResponse(code: AppErrorCode, message?: string) {
  return new Response(JSON.stringify({ ok: false, error: code, message }), {
    status: toStatus(code),
    headers: { "Content-Type": "application/json", "x-error-code": code },
  })
}
