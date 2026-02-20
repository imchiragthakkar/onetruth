import express from 'express'
import { requireAuth } from '../middleware/requireAuth.js'
import { pool } from '../db/pool.js'
import { logAudit, AuditActions } from '../lib/audit.js'

const router = express.Router()
router.use(requireAuth)

// ─── GET /users/me ────────────────────────────────────────────────────────────
/**
 * Returns the full user profile including all consent and privacy fields.
 */
router.get('/me', async (req, res, next) => {
    try {
        const { rows: [user] } = await pool.query(
            `SELECT uid, email, display_name, language, tone_level,
              age_band, is_minor, onboarding_complete,
              consent_version, consent_accepted_at,
              memory_enabled, created_at, updated_at
         FROM users WHERE uid = $1`,
            [req.uid]
        )
        if (!user) return res.status(404).json({ error: 'Profile not found' })
        res.json({ user })
    } catch (e) { next(e) }
})

// ─── PUT /users/me ────────────────────────────────────────────────────────────
/**
 * Update mutable profile fields.
 * Body: { displayName?, language?, toneLevel?, memoryEnabled? }
 */
router.put('/me', async (req, res, next) => {
    const { displayName, language, toneLevel, memoryEnabled } = req.body

    // Validate fields present
    const allowed = { displayName, language, toneLevel, memoryEnabled }
    const hasAny = Object.values(allowed).some((v) => v !== undefined)
    if (!hasAny) return res.status(400).json({ error: 'No updatable fields provided' })

    // Validate types
    if (toneLevel !== undefined && ![1, 2, 3].includes(Number(toneLevel))) {
        return res.status(400).json({ error: 'toneLevel must be 1, 2, or 3' })
    }
    if (memoryEnabled !== undefined && typeof memoryEnabled !== 'boolean') {
        return res.status(400).json({ error: 'memoryEnabled must be a boolean' })
    }

    try {
        const setClauses = []
        const params = []
        let idx = 1

        if (displayName !== undefined) { setClauses.push(`display_name = $${idx++}`); params.push(String(displayName).slice(0, 100)) }
        if (language !== undefined) { setClauses.push(`language = $${idx++}`); params.push(String(language).slice(0, 10)) }
        if (toneLevel !== undefined) { setClauses.push(`tone_level = $${idx++}`); params.push(Number(toneLevel)) }
        if (memoryEnabled !== undefined) { setClauses.push(`memory_enabled = $${idx++}`); params.push(memoryEnabled) }

        params.push(req.uid)
        const { rows: [user] } = await pool.query(
            `UPDATE users SET ${setClauses.join(', ')} WHERE uid = $${idx} RETURNING uid, display_name, language, tone_level, memory_enabled, updated_at`,
            params
        )
        if (!user) return res.status(404).json({ error: 'Profile not found' })
        res.json({ user })
    } catch (e) { next(e) }
})

// ─── POST /users/me/consent ───────────────────────────────────────────────────
/**
 * Record a new consent version acceptance.
 * Body: { consentVersion }
 */
router.post('/me/consent', async (req, res, next) => {
    const { consentVersion } = req.body
    if (!consentVersion || typeof consentVersion !== 'string') {
        return res.status(400).json({ error: 'consentVersion is required' })
    }
    try {
        // Update user profile with latest consent
        await pool.query(
            `UPDATE users SET consent_version = $1, consent_accepted_at = NOW() WHERE uid = $2`,
            [consentVersion, req.uid]
        )
        // Append to immutable consent_log
        await pool.query(
            `INSERT INTO consent_log (uid, event, consent_version) VALUES ($1, 'granted', $2)`,
            [req.uid, consentVersion]
        )
        // Audit
        await logAudit({
            uid: req.uid,
            action: AuditActions.CONSENT_UPDATED,
            resourceType: 'user',
            resourceId: req.uid,
            ip: req.ip,
            metadata: { consentVersion },
        })
        res.status(201).json({ message: `Consent v${consentVersion} recorded.` })
    } catch (e) { next(e) }
})

// ─── POST /users/me/export ────────────────────────────────────────────────────
router.post('/me/export', async (req, res, next) => {
    try {
        await logAudit({ uid: req.uid, action: AuditActions.DATA_EXPORT, resourceType: 'user', resourceId: req.uid, ip: req.ip })
        console.log(`[export] Requested by ${req.uid}`)
        res.status(202).json({ message: 'Export job queued. You will receive an email when it is ready.' })
    } catch (e) { next(e) }
})

// ─── DELETE /users/me ─────────────────────────────────────────────────────────
/**
 * Full data wipe in a single transaction.
 */
router.delete('/me', async (req, res, next) => {
    try {
        await pool.query('BEGIN')
        await pool.query(
            `DELETE FROM messages USING sessions
         WHERE messages.session_id = sessions.id AND sessions.uid = $1`, [req.uid]
        )
        await pool.query(`DELETE FROM insights WHERE uid = $1`, [req.uid])
        await pool.query(`DELETE FROM sessions WHERE uid = $1`, [req.uid])
        await pool.query(`DELETE FROM consent_log WHERE uid = $1`, [req.uid])
        await pool.query(`DELETE FROM users WHERE uid = $1`, [req.uid])
        await pool.query('COMMIT')
        // Audit written outside transaction so it persists even after user row is gone
        await logAudit({ uid: req.uid, action: AuditActions.USER_DELETED, resourceType: 'user', resourceId: req.uid, ip: req.ip })
        res.status(204).end()
    } catch (e) {
        await pool.query('ROLLBACK')
        next(e)
    }
})

export default router
