type Attr = Record<string, string | number | boolean>

let otelInitPromise: Promise<void> | null = null
export function initOtel() {
  if (!process.env.OTEL_COLLECTOR_ENDPOINT) return
  if (!otelInitPromise) {
    otelInitPromise = (async () => {
      try {
        const dynamicImport = new Function("p", "return import(p)") as (p: string) => Promise<any>
        const sdkNode = await dynamicImport("@opentelemetry/sdk-node")
        const otlpHttp = await dynamicImport("@opentelemetry/exporter-trace-otlp-http")
        const auto = await dynamicImport("@opentelemetry/auto-instrumentations-node").catch(() => null)
        const { NodeSDK } = sdkNode as any
        const { OTLPTraceExporter } = otlpHttp as any
        const exporter = new OTLPTraceExporter({ url: process.env.OTEL_COLLECTOR_ENDPOINT })
        const instrumentations = auto?.getNodeAutoInstrumentations ? auto.getNodeAutoInstrumentations() : undefined
        const sdk = new NodeSDK({ traceExporter: exporter, instrumentations })
        await sdk.start()
      } catch {}
    })()
  }
}

export function startSpan(name: string, attrs?: Attr) {
  const start = Date.now()
  return {
    end(additional?: Attr) {
      const dur = Date.now() - start
      const meta = { duration_ms: dur, ...(attrs || {}), ...(additional || {}) }
      if (process.env.NODE_ENV !== "production") console.log(`[trace] ${name}`, meta)
    },
  }
}
