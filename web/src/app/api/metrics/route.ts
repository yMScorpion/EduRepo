import { withMetrics } from "@/lib/api"
import { renderPrometheus } from "@/lib/metrics"

async function handler() {
  const body = renderPrometheus()
  return new Response(body, { status: 200, headers: { "Content-Type": "text/plain; version=0.0.4" } })
}

export const GET = withMetrics("/api/metrics", handler)
