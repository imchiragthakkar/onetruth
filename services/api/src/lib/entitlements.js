/**
 * entitlements.js — GS-048
 *
 * Server-side entitlement resolver.
 * Queries the user's active subscription and returns their entitlement set.
 * Critical rule: crisis_help is ALWAYS true regardless of tier.
 */
import { pool } from '../db/pool.js'

/**
 * @typedef {object} Entitlements
 * @property {number}  ai_sessions          - -1 = unlimited
 * @property {number}  bookings_per_month   - per-calendar-month cap
 * @property {boolean} memory
 * @property {boolean} wisdom
 * @property {boolean} insights
 * @property {boolean} crisis_help          - ALWAYS true
 * @property {boolean} [unlimited_bookings]
 */

/** Default free-tier entitlements used as fallback if no subscription row exists */
const FREE_ENTITLEMENTS = {
    ai_sessions: -1,
    bookings_per_month: 0,
    memory: false,
    wisdom: false,
    insights: false,
    crisis_help: true,
}

/**
 * Resolve entitlements for a given user UID.
 * Falls back to FREE_ENTITLEMENTS if user has no subscription row.
 * Always enforces crisis_help = true.
 *
 * @param {string} uid
 * @returns {Promise<Entitlements>}
 */
export async function getEntitlements(uid) {
    const { rows } = await pool.query(
        `SELECT t.entitlements, s.status
       FROM user_subscriptions s
       JOIN subscription_tiers t ON t.id = s.tier_id
      WHERE s.uid = $1
        AND s.status IN ('active', 'past_due')
      LIMIT 1`,
        [uid]
    )

    const base = rows.length ? rows[0].entitlements : FREE_ENTITLEMENTS
    // crisis_help is ALWAYS true regardless of what is stored in the JSONB
    return { ...FREE_ENTITLEMENTS, ...base, crisis_help: true }
}

/**
 * Express middleware factory.
 * Returns 403 if the user lacks the named entitlement.
 * Entitlement values:
 *   - boolean: must be true
 *   - number: must be > 0 or -1 (unlimited)
 *
 * Usage:
 *   router.post('/bookings', requireEntitlement('bookings_per_month'), handler)
 *
 * Note: crisis-related routes should NEVER use this middleware.
 *
 * @param {string} key - entitlement key to check
 */
export function requireEntitlement(key) {
    return async (req, res, next) => {
        try {
            const entitlements = await getEntitlements(req.uid)
            const val = entitlements[key]

            const allowed =
                val === true ||
                val === -1 ||
                (typeof val === 'number' && val > 0)

            if (!allowed) {
                return res.status(403).json({
                    error: 'Upgrade required',
                    entitlement: key,
                    currentTier: await _getCurrentTierId(req.uid),
                    upgradeUrl: '/subscriptions/tiers',
                })
            }
            // Attach to request for downstream rate-limit checks
            req.entitlements = entitlements
            next()
        } catch (e) { next(e) }
    }
}

/** Internal: get current tier ID for error response context */
async function _getCurrentTierId(uid) {
    const { rows } = await pool.query(
        `SELECT tier_id FROM user_subscriptions WHERE uid = $1 LIMIT 1`,
        [uid]
    )
    return rows[0]?.tier_id ?? 'free'
}
