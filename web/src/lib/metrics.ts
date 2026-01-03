let counters: Record<string, number> = {}
let durations: Record<string, { sum: number; count: number; buckets: Record<number, number> }> = {}
let dbDurations: Record<string, { sum: number; count: number; buckets: Record<number, number> }> = {}
const bucketBounds = [10, 50, 100, 250, 500, 1000, 2500]

export function inc(name: string, value = 1) {
  counters[name] = (counters[name] || 0) + value
}

export function incLabeled(name: string, labels: Record<string, string>, value = 1) {
  const parts = Object.entries(labels).map(([k, v]) => `${k}="${v}"`).join(",")
  const key = `${name}{${parts}}`
  counters[key] = (counters[key] || 0) + value
}

export function observe(route: string, ms: number) {
  const cur = durations[route] || { sum: 0, count: 0, buckets: {} }
  cur.sum += ms
  cur.count += 1
  let placed = false
  for (const b of bucketBounds) {
    if (ms <= b) {
      cur.buckets[b] = (cur.buckets[b] || 0) + 1
      placed = true
      break
    }
  }
  if (!placed) cur.buckets[Infinity as unknown as number] = (cur.buckets[Infinity as unknown as number] || 0) + 1
  durations[route] = cur
}

export function observeDb(query: string, ms: number) {
  const cur = dbDurations[query] || { sum: 0, count: 0, buckets: {} }
  cur.sum += ms
  cur.count += 1
  let placed = false
  for (const b of bucketBounds) {
    if (ms <= b) {
      cur.buckets[b] = (cur.buckets[b] || 0) + 1
      placed = true
      break
    }
  }
  if (!placed) dbDurations[query] = { ...cur, buckets: { ...cur.buckets, [Infinity as unknown as number]: (cur.buckets[Infinity as unknown as number] || 0) + 1 } }
  else dbDurations[query] = cur
}

export function reset() {
  counters = {}
  durations = {}
  dbDurations = {}
}

export function renderPrometheus() {
  const lines: string[] = []
  for (const [k, v] of Object.entries(counters)) lines.push(`${k} ${v}`)
  for (const [route, d] of Object.entries(durations)) {
    let cumulative = 0
    for (const b of bucketBounds) {
      cumulative += d.buckets[b] || 0
      lines.push(`http_request_duration_ms_bucket{route="${route}",le="${b}"} ${cumulative}`)
    }
    const inf = cumulative + (d.buckets[Infinity as unknown as number] || 0)
    lines.push(`http_request_duration_ms_bucket{route="${route}",le="+Inf"} ${inf}`)
    lines.push(`http_request_duration_ms_sum{route="${route}"} ${d.sum}`)
    lines.push(`http_request_duration_ms_count{route="${route}"} ${d.count}`)
  }
  for (const [q, d] of Object.entries(dbDurations)) {
    let cumulative = 0
    for (const b of bucketBounds) {
      cumulative += d.buckets[b] || 0
      lines.push(`db_query_duration_ms_bucket{query="${q}",le="${b}"} ${cumulative}`)
    }
    const inf = cumulative + (d.buckets[Infinity as unknown as number] || 0)
    lines.push(`db_query_duration_ms_bucket{query="${q}",le="+Inf"} ${inf}`)
    lines.push(`db_query_duration_ms_sum{query="${q}"} ${d.sum}`)
    lines.push(`db_query_duration_ms_count{query="${q}"} ${d.count}`)
  }
  let total = 0
  const agg: Record<number, number> = {}
  for (const d of Object.values(durations)) {
    for (const b of bucketBounds) agg[b] = (agg[b] || 0) + (d.buckets[b] || 0)
    total += d.count
  }
  let p95 = 0
  let cum = 0
  const cutoff = total * 0.95
  for (const b of bucketBounds) {
    cum += agg[b] || 0
    if (cum >= cutoff) { p95 = b; break }
  }
  if (p95 === 0) p95 = bucketBounds[bucketBounds.length - 1]
  const totalReqKey = Object.keys(counters).filter(k => k.startsWith('http_requests_total')).reduce((s, k) => s + (counters[k] || 0), 0)
  const errorsKey = Object.keys(counters).filter(k => k.includes('status="500"')).reduce((s, k) => s + (counters[k] || 0), 0)
  const errRate = totalReqKey > 0 ? errorsKey / totalReqKey : 0
  lines.push(`edurepo_api_latency_p95_ms ${p95}`)
  lines.push(`edurepo_api_error_rate ${errRate}`)
  return lines.join("\n")
}
