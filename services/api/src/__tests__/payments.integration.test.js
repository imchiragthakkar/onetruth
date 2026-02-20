/**
 * Integration tests — payments webhook
 */
import { describe, it, expect, vi, beforeAll } from 'vitest'
import crypto from 'node:crypto'
import request from 'supertest'

vi.mock('firebase-admin', () => ({
    default: {
        apps: [], initializeApp: vi.fn(),
        auth: () => ({ verifyIdToken: vi.fn().mockResolvedValue({ uid: 'u1', email: 'e@e.com', role: 'user' }) }),
    },
}))
vi.mock('../db/pool.js', () => ({
    pool: { query: vi.fn().mockResolvedValue({ rows: [], rowCount: 0 }) },
}))
vi.mock('../lib/audit.js', () => ({
    logAudit: vi.fn().mockResolvedValue(undefined),
    AuditActions: {},
}))
vi.mock('../lib/logger.js', () => ({
    logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}))
vi.mock('../lib/metrics.js', () => ({
    metricsMiddleware: vi.fn((_r, _s, n) => n()),
    metricsHandler: vi.fn(),
    paymentFailuresTotal: { inc: vi.fn() },
    safetyEscalationsTotal: { inc: vi.fn() },
    bookingCreatedTotal: { inc: vi.fn() },
    httpRequestsTotal: { inc: vi.fn() },
    httpRequestDuration: { observe: vi.fn() },
    activeConsultSessions: { inc: vi.fn(), dec: vi.fn() },
}))

const WEBHOOK_SECRET = 'test-webhook-secret'

function makeWebhookBody(event, paymentId = 'pay_test123') {
    return JSON.stringify({
        event,
        payload: { payment: { entity: { id: paymentId, order_id: 'order_test' } } },
    })
}

function sign(body) {
    return crypto.createHmac('sha256', WEBHOOK_SECRET).update(body).digest('hex')
}

let app

beforeAll(async () => {
    process.env.RAZORPAY_WEBHOOK_SECRET = WEBHOOK_SECRET
    const mod = await import('../index.js')
    app = mod.default
})

describe('Payments webhook — signature verification', () => {
    it('missing signature → 400', async () => {
        const body = makeWebhookBody('payment.authorized')
        const res = await request(app)
            .post('/payments/webhook')
            .set('Content-Type', 'application/json')
            .send(body)
        expect(res.status).toBe(400)
    })

    it('bad signature → 401', async () => {
        const body = makeWebhookBody('payment.authorized')
        const res = await request(app)
            .post('/payments/webhook')
            .set('Content-Type', 'application/json')
            .set('x-razorpay-signature', 'badsig')
            .send(body)
        expect(res.status).toBe(401)
    })

    it('valid signature → 200', async () => {
        const body = makeWebhookBody('payment.authorized')
        const sig = sign(body)
        const res = await request(app)
            .post('/payments/webhook')
            .set('Content-Type', 'application/json')
            .set('x-razorpay-signature', sig)
            .send(body)
        expect(res.status).toBe(200)
        expect(res.body.received).toBe(true)
    })
})
