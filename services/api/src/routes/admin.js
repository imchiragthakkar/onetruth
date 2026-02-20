import express from 'express'
import admin from 'firebase-admin'
import { requireAuth } from '../middleware/requireAuth.js'
import { requireRole } from '../middleware/requireRole.js'
import { pool } from '../db/pool.js'
import { logAudit } from '../lib/audit.js'
import { logger } from '../lib/logger.js'
import { strictLimiter } from '../lib/rateLimits.js'

const router = express.Router()
router.use(requireAuth, requireRole('admin'), strictLimiter)

// ─── GET /admin/flags ───────────────────────────────────────────────────────────
/**
 * List all feature flags.
 */
router.get('/flags', async (_req, res, next) => {
    try {
        const { rows } = await pool.query(
            `SELECT key, value, description, updated_at FROM feature_flags ORDER BY key`
        )
        res.json({ flags: rows })
    } catch (e) { next(e) }
})

// ─── PUT /admin/flags/:key ──────────────────────────────────────────────────────
/**
 * Update a single feature flag value.
 * Body: { value: <any JSON-serializable> }
 */
router.put('/flags/:key', async (req, res, next) => {
    try {
        const { value } = req.body
        if (value === undefined) return res.status(400).json({ error: 'value is required' })

        const { rows: [flag] } = await pool.query(
            `UPDATE feature_flags SET value = $1, updated_at = NOW()
        WHERE key = $2 RETURNING key, value, updated_at`,
            [JSON.stringify(value), req.params.key]
        )
        if (!flag) return res.status(404).json({ error: 'Flag not found' })

        await logAudit({
            uid: req.uid, action: 'admin.flag_updated',
            resourceType: 'feature_flag', resourceId: req.params.key,
            ip: req.ip, metadata: { newValue: value },
        })
        logger.info('[admin] Flag updated', { key: req.params.key })
        res.json({ flag })
    } catch (e) { next(e) }
})

// ─── GET /admin/safety-events ───────────────────────────────────────────────────
/**
 * List recent safety escalation events (handoff_log).
 * Only shows minimal data: uid_hash, risk_level, created_at. No message content.
 * Query: ?limit=20&cursor=<created_at ISO>
 */
router.get('/safety-events', async (req, res, next) => {
    try {
        const limit = Math.min(parseInt(req.query.limit ?? '20', 10), 100)
        const cursor = req.query.cursor ?? null

        let q = `SELECT id, uid_hash, risk_level, action_taken, created_at
               FROM handoff_log`
        const p = []
        let idx = 1

        if (cursor) { q += ` WHERE created_at < $${idx++}`; p.push(cursor) }
        p.push(limit)
        q += ` ORDER BY created_at DESC LIMIT $${idx}`

        const { rows } = await pool.query(q, p)
        const nextCursor = rows.length === limit ? rows[rows.length - 1].created_at : null
        res.json({ events: rows, nextCursor })
    } catch (e) { next(e) }
})

// ─── GET /admin/users/:uid/summary ──────────────────────────────────────────────
/**
 * User summary for support — no message content, no PII beyond what's needed.
 * Shows: subscription tier, booking count, consent version, created_at.
 */
router.get('/users/:uid/summary', async (req, res, next) => {
    try {
        const uid = req.params.uid

        const [
            { rows: [user] },
            { rows: [sub] },
            { rows: [{ booking_count }] },
        ] = await Promise.all([
            pool.query(
                `SELECT uid, created_at, updated_at FROM users WHERE uid = $1`,
                [uid]
            ),
            pool.query(
                `SELECT us.status, st.slug AS tier, us.period_end
           FROM user_subscriptions us
           JOIN subscription_tiers st ON st.id = us.tier_id
          WHERE us.uid = $1`,
                [uid]
            ),
            pool.query(
                `SELECT COUNT(*) AS booking_count FROM bookings WHERE user_uid = $1`,
                [uid]
            ),
        ])
        if (!user) return res.status(404).json({ error: 'User not found' })

        res.json({
            summary: {
                uid: user.uid,
                createdAt: user.created_at,
                tier: sub?.tier ?? 'free',
                subStatus: sub?.status ?? 'none',
                periodEnd: sub?.period_end ?? null,
                bookingCount: parseInt(booking_count, 10),
            },
        })
    } catch (e) { next(e) }
})

// ─── POST /admin/set-role ───────────────────────────────────────────────────────
/**
 * Assign a Firebase custom claim role to a user.
 * Body: { targetUid, role: 'user'|'doctor'|'admin' }
 */
router.post('/set-role', async (req, res, next) => {
    try {
        const { targetUid, role } = req.body
        if (!targetUid || !['user', 'doctor', 'admin'].includes(role))
            return res.status(400).json({ error: 'targetUid and role (user|doctor|admin) required' })

        await admin.auth().setCustomUserClaims(targetUid, { role })

        await logAudit({
            uid: req.uid, action: 'admin.role_assigned',
            resourceType: 'user', resourceId: targetUid,
            ip: req.ip, metadata: { role },
        })
        logger.info('[admin] Role assigned', { targetUid: '[REDACTED]', role })
        res.json({ message: `Role '${role}' assigned`, targetUid })
    } catch (e) { next(e) }
})

export default router
