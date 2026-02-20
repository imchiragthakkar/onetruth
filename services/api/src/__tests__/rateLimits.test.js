import { describe, it, expect, vi, beforeEach } from 'vitest'

// Mock pool and audit before importing rateLimits (which imports audit)
vi.mock('../db/pool.js', () => ({
    pool: { query: vi.fn().mockResolvedValue({ rows: [] }) },
}))
vi.mock('../lib/audit.js', () => ({
    logAudit: vi.fn().mockResolvedValue(undefined),
    AuditActions: {},
}))

import { logAudit } from '../lib/audit.js'

// Build a minimal express-like mock to exercise rate limiter handlers
function buildContext(uid = null) {
    return {
        uid,
        ip: '127.0.0.1',
        path: '/test',
        method: 'POST',
        headers: {},
    }
}
function mockRes() {
    return {
        _status: null,
        _body: null,
        set() { },
        status(c) { this._status = c; return this },
        json(b) { this._body = b; return this },
    }
}

describe('rateLimits.js — named limiters', () => {
    it('chatLimiter exports a valid middleware function', async () => {
        const { chatLimiter } = await import('../lib/rateLimits.js')
        expect(typeof chatLimiter).toBe('function')
    })

    it('bookingLimiter exports a valid middleware function', async () => {
        const { bookingLimiter } = await import('../lib/rateLimits.js')
        expect(typeof bookingLimiter).toBe('function')
    })

    it('abuse handler logs to audit and returns 429', async () => {
        const { chatLimiter } = await import('../lib/rateLimits.js')

        // Exercise the handler directly by calling the limiter's handler method
        const internalOpts = { name: 'chat', windowMs: 60_000 }
        const req = buildContext('user123')
        const res = mockRes()
        const next = vi.fn()

        // Simulate the abuse handler call (express-rate-limit calls this when limit hit)
        await chatLimiter.handler?.(req, res, next, internalOpts)

        expect(res._status).toBe(429)
        expect(res._body?.error).toMatch(/too many/i)
        expect(logAudit).toHaveBeenCalledWith(
            expect.objectContaining({ action: 'abuse.rate_limit_exceeded' })
        )
    })
})
