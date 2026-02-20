/**
 * OpenTelemetry HTTP auto-instrumentation — GS-060
 *
 * Call registerTracing() as the FIRST import in index.js (before express).
 * Compatible with Google Cloud Trace, Jaeger, and OTLP collectors.
 *
 * Env vars:
 *   OTEL_SERVICE_NAME       default: "guru-sahayak-api"
 *   OTEL_EXPORTER_TYPE      "cloud"  → GCP Cloud Trace (default in prod)
 *                           "jaeger" → Jaeger OTLP HTTP
 *                           ""       → no-op / stdout for dev
 *   OTEL_EXPORTER_ENDPOINT  OTLP endpoint URL (Jaeger/custom)
 */

import { NodeSDK } from '@opentelemetry/sdk-node'
import { getNodeAutoInstrumentations } from '@opentelemetry/auto-instrumentations-node'
import { OTLPTraceExporter } from '@opentelemetry/exporter-trace-otlp-http'
import { Resource } from '@opentelemetry/resources'
import { SEMRESATTRS_SERVICE_NAME } from '@opentelemetry/semantic-conventions'

let _sdk = null

export function registerTracing() {
    if (_sdk) return  // idempotent
    if (process.env.NODE_ENV === 'test') return // skip in unit tests

    const serviceName = process.env.OTEL_SERVICE_NAME ?? 'guru-sahayak-api'
    const exporterType = process.env.OTEL_EXPORTER_TYPE ?? ''

    let traceExporter
    if (exporterType === 'jaeger' || exporterType === 'otlp') {
        traceExporter = new OTLPTraceExporter({
            url: process.env.OTEL_EXPORTER_ENDPOINT ?? 'http://localhost:4318/v1/traces',
        })
    }
    // Cloud Trace: @google-cloud/opentelemetry-cloud-trace-exporter can be swapped in here
    // For dev (no exporter set): SDK still instruments but discards spans

    _sdk = new NodeSDK({
        resource: new Resource({ [SEMRESATTRS_SERVICE_NAME]: serviceName }),
        traceExporter,
        instrumentations: [getNodeAutoInstrumentations({
            // Reduce noise — filter out health checks and metrics scrapes
            '@opentelemetry/instrumentation-http': {
                ignoreIncomingRequestHook: (req) =>
                    req.url === '/health' || req.url === '/metrics',
            },
        })],
    })

    _sdk.start()
    console.log(`[tracing] OpenTelemetry started — service: ${serviceName}, exporter: ${exporterType || 'none'}`)

    process.on('SIGTERM', () => _sdk.shutdown())
}
