import { describe, it, expect, vi, beforeEach } from 'vitest'

// ── Simulate the requireRole middleware in isolation ────────────────────────
// We import the factory after setting up env so crypto.js doesn't blow up
vi.mock('../lib/audit.js', () => ({
    logAudit: vi.fn().mockResolvedValue(undefined),
    AuditActions: {},
}))

const { requireRole } = await import('../middleware/requireRole.js')

function mockRes() {
    const res = {
        _status: null,
        _body: null,
        status(code) { this._status = code; return this },
        json(body) { this._body = body; return this },
    }
    return res
}

describe('requireRole', () => {
    it('throws on unknown role arg', () => {
        expect(() => requireRole('superuser')).toThrow()
    })

    it('passes when req.role matches exactly', () => {
        const fn = requireRole('doctor')
        const req = { role: 'doctor' }
        const res = mockRes()
        const next = vi.fn()
        fn(req, res, next)
        expect(next).toHaveBeenCalledOnce()
        expect(res._status).toBeNull()
    })

    it('admin passes doctor gate (hierarchy)', () => {
        const fn = requireRole('doctor')
        const req = { role: 'admin' }
        const res = mockRes()
        const next = vi.fn()
        fn(req, res, next)
        expect(next).toHaveBeenCalledOnce()
    })

    it('user is rejected at doctor gate', () => {
        const fn = requireRole('doctor')
        const req = { role: 'user' }
        const res = mockRes()
        const next = vi.fn()
        fn(req, res, next)
        expect(next).not.toHaveBeenCalled()
        expect(res._status).toBe(403)
    })

    it('user is rejected at admin gate', () => {
        const fn = requireRole('admin')
        const req = { role: 'user' }
        const res = mockRes()
        const next = vi.fn()
        fn(req, res, next)
        expect(res._status).toBe(403)
        expect(res._body.yourRole).toBe('user')
    })

    it('doctor is rejected at admin gate', () => {
        const fn = requireRole('admin')
        const req = { role: 'doctor' }
        const res = mockRes()
        const next = vi.fn()
        fn(req, res, next)
        expect(res._status).toBe(403)
    })

    it('defaults missing req.role to user (403 at doctor gate)', () => {
        const fn = requireRole('doctor')
        const req = {}
        const res = mockRes()
        const next = vi.fn()
        fn(req, res, next)
        expect(res._status).toBe(403)
    })
})
