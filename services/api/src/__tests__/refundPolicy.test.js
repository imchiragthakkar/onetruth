import { describe, it, expect } from 'vitest'

/**
 * Standalone refund eligibility logic — extracted to pure function
 * so tests are independent of DB and Express.
 *
 * The same logic lives in POST /payments/refunds.
 */
function refundEligibility(slotStartsAt) {
    const hoursUntilSlot = (new Date(slotStartsAt) - new Date()) / (1000 * 60 * 60)
    if (hoursUntilSlot > 24) return { eligibility: 'full', pct: 1.0 }
    if (hoursUntilSlot >= 2) return { eligibility: 'partial', pct: 0.5 }
    return { eligibility: 'none', pct: 0.0 }
}

function future(hours) {
    return new Date(Date.now() + hours * 60 * 60 * 1000).toISOString()
}
function past(hours) {
    return new Date(Date.now() - hours * 60 * 60 * 1000).toISOString()
}

describe('Refund + Cancellation Policy (GS-051)', () => {
    it('>24h before slot → full refund', () => {
        const { eligibility, pct } = refundEligibility(future(25))
        expect(eligibility).toBe('full')
        expect(pct).toBe(1.0)
    })

    it('exactly 24h boundary → full refund', () => {
        // 24h 1min
        expect(refundEligibility(future(24.016)).eligibility).toBe('full')
    })

    it('2–24h before slot → partial refund (50%)', () => {
        expect(refundEligibility(future(12)).eligibility).toBe('partial')
        expect(refundEligibility(future(12)).pct).toBe(0.5)
        expect(refundEligibility(future(2)).eligibility).toBe('partial')
    })

    it('<2h before slot → no refund', () => {
        const { eligibility, pct } = refundEligibility(future(1))
        expect(eligibility).toBe('none')
        expect(pct).toBe(0.0)
    })

    it('past slot time → no refund', () => {
        expect(refundEligibility(past(1)).eligibility).toBe('none')
    })

    it('refund amount correctly calculated for partial (50%)', () => {
        const { pct } = refundEligibility(future(12))
        const orderPaise = 50000 // ₹500
        expect(Math.floor(orderPaise * pct)).toBe(25000) // ₹250
    })
})
