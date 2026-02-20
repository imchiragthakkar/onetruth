/**
 * Integration tests — auth middleware
 * Tests real Express route behavior with mocked Firebase Admin and DB.
 */
import { describe, it, expect, vi, beforeAll } from 'vitest'
import request from 'supertest'

// Mock Firebase Admin before any import
vi.mock('firebase-admin', () => ({
    default: {
        apps: [],
        initializeApp: vi.fn(),
        auth: () => ({
            verifyIdToken: vi.fn().mockImplementation(async (token) => {
                if (token === 'valid-token') return { uid: 'u1', email: 'test@test.com', role: 'user' }
                if (token === 'admin-token') return { uid: 'admin1', email: 'a@a.com', role: 'admin' }
                if (token === 'doctor-token') return { uid: 'doc1', email: 'd@d.com', role: 'doctor' }
                throw new Error('Invalid token')
            }),
        }),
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

let app

beforeAll(async () => {
    const mod = await import('../index.js')
    app = mod.default
})

describe('Auth integration — requireAuth middleware', () => {
    it('POST /sessions without token → 401', async () => {
        const res = await request(app).post('/sessions').send({ locale: 'en' })
        expect(res.status).toBe(401)
    })

    it('POST /sessions with invalid token → 401', async () => {
        const res = await request(app)
            .post('/sessions')
            .set('Authorization', 'Bearer bad-token')
            .send({ locale: 'en' })
        expect(res.status).toBe(401)
    })

    it('POST /sessions with valid token → not 401 (may fail for other reasons)', async () => {
        const res = await request(app)
            .post('/sessions')
            .set('Authorization', 'Bearer valid-token')
            .send({ locale: 'en' })
        // Should not be 401 — may be 400 or 500 due to missing DB data
        expect(res.status).not.toBe(401)
    })
})

describe('RBAC integration — admin gate', () => {
    it('GET /admin/flags without token → 401', async () => {
        const res = await request(app).get('/admin/flags')
        expect(res.status).toBe(401)
    })

    it('GET /admin/flags with user token → 403', async () => {
        const res = await request(app)
            .get('/admin/flags')
            .set('Authorization', 'Bearer valid-token')
        expect(res.status).toBe(403)
    })

    it('GET /admin/flags with admin token → not 403', async () => {
        const res = await request(app)
            .get('/admin/flags')
            .set('Authorization', 'Bearer admin-token')
        expect(res.status).not.toBe(403)
        expect(res.status).not.toBe(401)
    })
})
