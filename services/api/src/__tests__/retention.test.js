import { describe, it, expect, vi, beforeEach } from 'vitest'

const mockQuery = vi.fn()
vi.mock('../db/pool.js', () => ({ pool: { query: mockQuery } }))
vi.mock('../lib/audit.js', () => ({
    logAudit: vi.fn().mockResolvedValue(undefined),
    AuditActions: {},
}))
vi.mock('../lib/logger.js', () => ({
    logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}))

describe('retention.js — soft-delete and hard-delete', () => {
    beforeEach(() => {
        mockQuery.mockReset()
        process.env.RETENTION_DAYS = '365'
        process.env.DELETION_GRACE_DAYS = '30'
    })

    it('runRetentionSweep calls UPDATE with correct interval', async () => {
        mockQuery.mockResolvedValueOnce({ rowCount: 3 })

        const { runRetentionSweep } = await import('../jobs/retention.js')
        const result = await runRetentionSweep()

        expect(result.sessionsSoftDeleted).toBe(3)
        const [sql] = mockQuery.mock.calls[0]
        expect(sql).toContain('deleted_at = NOW()')
        expect(sql).toContain('365 days')
    })

    it('runDeletionSweep skips if no candidates', async () => {
        mockQuery
            .mockResolvedValueOnce({ rows: [] }) // SELECT candidates

        const { runDeletionSweep } = await import('../jobs/retention.js')
        const result = await runDeletionSweep()

        expect(result.usersHardDeleted).toBe(0)
        expect(mockQuery).toHaveBeenCalledTimes(1)
    })

    it('runDeletionSweep hard-deletes past-grace-period users', async () => {
        const candidates = [{ uid: 'u1' }, { uid: 'u2' }]
        mockQuery
            .mockResolvedValueOnce({ rows: candidates }) // SELECT
            .mockResolvedValueOnce({ rowCount: 1 })      // DELETE u1
            .mockResolvedValueOnce({ rowCount: 1 })      // DELETE u2

        const { runDeletionSweep } = await import('../jobs/retention.js')
        const result = await runDeletionSweep()

        expect(result.usersHardDeleted).toBe(2)
    })

    it('generateUserExport returns structured archive with correct keys', async () => {
        // Mock 5 parallel queries
        mockQuery
            .mockResolvedValueOnce({ rows: [{ uid: 'u1', created_at: new Date().toISOString() }] })
            .mockResolvedValueOnce({ rows: [] })   // sessions
            .mockResolvedValueOnce({ rows: [] })   // bookings
            .mockResolvedValueOnce({ rows: [] })   // memory
            .mockResolvedValueOnce({ rows: [] })   // subscriptions

        vi.resetModules()
        const { generateUserExport } = await import('../jobs/retention.js')
        const archive = await generateUserExport('u1')

        expect(archive).toHaveProperty('exportedAt')
        expect(archive).toHaveProperty('schemaVersion', '1.0')
        expect(archive).toHaveProperty('sessions')
        expect(archive).toHaveProperty('bookings')
        expect(archive.notice).toMatch(/message content/i)
    })
})
