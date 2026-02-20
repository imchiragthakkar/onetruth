/**
 * Prometheus metrics — GS-060
 *
 * Instrumentation:
 *   http_requests_total          (counter)   — labelled by method, route, status
 *   http_request_duration_ms     (histogram) — request latency
 *   safety_escalations_total     (counter)   — crisis / handoff events
 *   payment_failures_total       (counter)   — payment webhook failures
 *   booking_created_total        (counter)   — successful bookings
 *   active_consult_sessions      (gauge)     — currently open consult sessions
 *
 * GET /metrics is IP-allowlisted (see index.js mount).
 */

import client from 'prom-client'

// Default Node.js process metrics (memory, CPU, event loop lag)
client.collectDefaultMetrics({ prefix: 'gs_' })

export const httpRequestsTotal = new client.Counter({
    name: 'gs_http_requests_total',
    help: 'Total HTTP requests by method, route, and status code',
    labelNames: ['method', 'route', 'status'],
})

export const httpRequestDuration = new client.Histogram({
    name: 'gs_http_request_duration_ms',
    help: 'HTTP request duration in milliseconds',
    labelNames: ['method', 'route', 'status'],
    buckets: [10, 50, 100, 250, 500, 1000, 2500, 5000],
})

export const safetyEscalationsTotal = new client.Counter({
    name: 'gs_safety_escalations_total',
    help: 'Crisis / handoff escalations triggered',
    labelNames: ['risk_level', 'source'],
})

export const paymentFailuresTotal = new client.Counter({
    name: 'gs_payment_failures_total',
    help: 'Payment failures by provider and event type',
    labelNames: ['provider', 'event_type'],
})

export const bookingCreatedTotal = new client.Counter({
    name: 'gs_booking_created_total',
    help: 'Bookings successfully created',
    labelNames: ['entitlement_tier'],
})

export const activeConsultSessions = new client.Gauge({
    name: 'gs_active_consult_sessions',
    help: 'Currently open (started, not ended) teleconsult sessions',
})

/**
 * Express middleware — record request count and duration.
 * Normalises numeric path segments to ':id' to prevent cardinality explosion.
 */
export function metricsMiddleware(req, res, next) {
    const start = Date.now()
    // Normalise route: /bookings/abc-123 → /bookings/:id
    const route = req.path.replace(
        /\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi,
        '/:id'
    ).replace(/\/[0-9]+/g, '/:id')

    res.on('finish', () => {
        const labels = { method: req.method, route, status: res.statusCode }
        httpRequestsTotal.inc(labels)
        httpRequestDuration.observe(labels, Date.now() - start)
    })
    next()
}

/** Prometheus scrape handler for GET /metrics */
export async function metricsHandler(_req, res) {
    res.set('Content-Type', client.register.contentType)
    res.end(await client.register.metrics())
}
