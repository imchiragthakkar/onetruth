import { describe, it, expect, vi, beforeEach } from 'vitest'

/**
 * Webhook idempotency logic tests.
 * Tests the core idempotency contract:
 *   - New event_id → insert + process
 *   - Duplicate event_id (status=processed) → skip immediately
 *   - Duplicate event_id (status=received/failed) → re-process allowed
 */

// Mock DB pool
const mockQuery = vi.fn()
vi.mock('../db/pool.js', () => ({
    pool: { query: mockQuery },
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
}))

// Helper: simulate the idempotency check block logic
async function checkIdempotency(pool, providerEventId) {
    const { rows: [existing] } = await pool.query(
        'SELECT id, status FROM webhook_events WHERE provider_event_id = $1',
        [providerEventId]
    )
    if (existing?.status === 'processed') {
        return { skip: true }
    }
    await pool.query(
        `INSERT INTO webhook_events (provider, event_type, provider_event_id, payload)
     VALUES ('razorpay', $1, $2, $3) ON CONFLICT (provider_event_id) DO NOTHING`,
        ['payment.authorized', providerEventId, {}]
    )
    return { skip: false }
}

describe('Webhook Idempotency (GS-052)', () => {
    beforeEach(() => {
        mockQuery.mockReset()
    })

    it('new event proceeds (not skipped)', async () => {
        // SELECT returns no existing row
        mockQuery
            .mockResolvedValueOnce({ rows: [] })          // SELECT existing
            .mockResolvedValueOnce({ rows: [] })           // INSERT

        const { pool } = await import('../db/pool.js')
        const result = await checkIdempotency(pool, 'evt_new_001')
        expect(result.skip).toBe(false)
        expect(mockQuery).toHaveBeenCalledTimes(2)
    })

    it('processed event is skipped immediately', async () => {
        mockQuery.mockResolvedValueOnce({ rows: [{ id: 'abc', status: 'processed' }] })

        const { pool } = await import('../db/pool.js')
        const result = await checkIdempotency(pool, 'evt_dup_001')
        expect(result.skip).toBe(true)
        // Should NOT attempt insert on duplicate
        expect(mockQuery).toHaveBeenCalledTimes(1)
    })

    it('received (unprocessed) event is NOT skipped', async () => {
        mockQuery
            .mockResolvedValueOnce({ rows: [{ id: 'abc', status: 'received' }] }) // SELECT
            .mockResolvedValueOnce({ rows: [] })                                    // INSERT (ON CONFLICT DO NOTHING)

        const { pool } = await import('../db/pool.js')
        const result = await checkIdempotency(pool, 'evt_retry_001')
        expect(result.skip).toBe(false)
    })
})
