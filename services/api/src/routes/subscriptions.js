import express from 'express'
import { requireAuth } from '../middleware/requireAuth.js'
import { pool } from '../db/pool.js'
import { getEntitlements } from '../lib/entitlements.js'

const router = express.Router()

/**
 * GET /subscriptions/tiers
 * Public — list all active tiers with entitlements and pricing.
 */
router.get('/tiers', async (_req, res, next) => {
    try {
        const { rows } = await pool.query(
            `SELECT id, display_name, price_paise_monthly, price_paise_annual, entitlements
         FROM subscription_tiers
        WHERE is_active = TRUE
        ORDER BY price_paise_monthly ASC`
        )
        res.json({ tiers: rows })
    } catch (e) { next(e) }
})

/**
 * GET /subscriptions/me
 * Returns own subscription status + fully resolved entitlements.
 */
router.get('/me', requireAuth, async (req, res, next) => {
    try {
        const { rows } = await pool.query(
            `SELECT s.id, s.tier_id, s.status,
              s.current_period_start, s.current_period_end,
              s.payment_provider_id, s.cancelled_at, s.created_at,
              t.display_name, t.price_paise_monthly, t.price_paise_annual
         FROM user_subscriptions s
         JOIN subscription_tiers t ON t.id = s.tier_id
        WHERE s.uid = $1`,
            [req.uid]
        )

        const subscription = rows[0] ?? null
        const entitlements = await getEntitlements(req.uid)
        res.json({ subscription, entitlements })
    } catch (e) { next(e) }
})

/**
 * POST /subscriptions/me
 * Create or upgrade subscription.
 * Body: { tierId, billingCycle: 'monthly'|'annual', paymentProviderId? }
 *
 * In production: call Razorpay to create subscription, store provider reference.
 * Currently: creates/updates the DB row immediately (stub — payment handled by /payments).
 */
router.post('/me', requireAuth, async (req, res, next) => {
    try {
        const { tierId, billingCycle = 'monthly', paymentProviderId = null } = req.body

        if (!['basic', 'pro'].includes(tierId)) {
            return res.status(400).json({ error: 'tierId must be "basic" or "pro"' })
        }
        if (!['monthly', 'annual'].includes(billingCycle)) {
            return res.status(400).json({ error: 'billingCycle must be "monthly" or "annual"' })
        }

        const { rows: [tier] } = await pool.query(
            `SELECT * FROM subscription_tiers WHERE id = $1 AND is_active = TRUE`,
            [tierId]
        )
        if (!tier) return res.status(404).json({ error: 'Tier not found or inactive' })

        const periodEnd = new Date()
        if (billingCycle === 'monthly') {
            periodEnd.setMonth(periodEnd.getMonth() + 1)
        } else {
            periodEnd.setFullYear(periodEnd.getFullYear() + 1)
        }

        const { rows: [sub] } = await pool.query(
            `INSERT INTO user_subscriptions (uid, tier_id, status, current_period_start, current_period_end, payment_provider_id)
       VALUES ($1, $2, 'active', NOW(), $3, $4)
       ON CONFLICT (uid) DO UPDATE SET
         tier_id                = EXCLUDED.tier_id,
         status                 = 'active',
         current_period_start   = NOW(),
         current_period_end     = EXCLUDED.current_period_end,
         payment_provider_id    = COALESCE(EXCLUDED.payment_provider_id, user_subscriptions.payment_provider_id),
         cancelled_at           = NULL,
         updated_at             = NOW()
       RETURNING id, uid, tier_id, status, current_period_start, current_period_end`,
            [req.uid, tierId, periodEnd, paymentProviderId]
        )

        const entitlements = await getEntitlements(req.uid)
        res.status(201).json({ subscription: sub, entitlements })
    } catch (e) { next(e) }
})

/**
 * DELETE /subscriptions/me
 * Cancel at period end — sets status to 'cancelled', records cancelled_at.
 * Does NOT immediately downgrade (period end handled by webhook/cron).
 */
router.delete('/me', requireAuth, async (req, res, next) => {
    try {
        const { rows: [sub] } = await pool.query(
            `UPDATE user_subscriptions
          SET status = 'cancelled', cancelled_at = NOW(), updated_at = NOW()
        WHERE uid = $1 AND status = 'active'
        RETURNING id, tier_id, status, current_period_end, cancelled_at`,
            [req.uid]
        )
        if (!sub) return res.status(404).json({ error: 'No active subscription to cancel' })
        res.json({ subscription: sub, message: `Subscription cancelled; access continues until ${sub.current_period_end ?? 'end of period'}.` })
    } catch (e) { next(e) }
})

export default router
