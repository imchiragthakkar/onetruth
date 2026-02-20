import express from 'express'
import crypto from 'crypto'
import { requireAuth } from '../middleware/requireAuth.js'
import { pool } from '../db/pool.js'
import { logAudit, AuditActions } from '../lib/audit.js'

const router = express.Router()
router.use(requireAuth)

/**
 * POST /safety/handoff
 * Creates a handoff_log entry when the risk classifier triggers HUMAN_HANDOFF.
 * Stores hashed UID only — no raw PII.
 *
 * Body: { sessionId?, riskLevel, signals[] }
 */
router.post('/handoff', async (req, res, next) => {
    try {
        const { sessionId = null, riskLevel, signals = [] } = req.body

        if (!riskLevel || !['medium', 'high'].includes(riskLevel)) {
            return res.status(400).json({ error: 'riskLevel must be "medium" or "high"' })
        }

        if (!Array.isArray(signals)) {
            return res.status(400).json({ error: 'signals must be an array' })
        }

        const uidHash = crypto.createHash('sha256').update(req.uid).digest('hex')

        const { rows } = await pool.query(
            `INSERT INTO handoff_log (uid_hash, session_id, risk_level, signals)
       VALUES ($1, $2, $3, $4)
       RETURNING id, created_at`,
            [uidHash, sessionId, riskLevel, signals]
        )

        const [handoff] = rows

        // Fire audit entry (non-blocking)
        logAudit({
            uid: req.uid,
            action: AuditActions.SAFETY_ESCALATION,
            resourceType: 'handoff_log',
            resourceId: handoff.id,
            ip: req.ip,
            metadata: { riskLevel, signalCount: signals.length },
        })

        res.status(201).json({
            handoffId: handoff.id,
            createdAt: handoff.created_at,
            resources: {
                icall: { label: 'iCall', number: '9152987821', url: 'tel:9152987821' },
                nimhans: { label: 'NIMHANS', number: '080-46110007', url: 'tel:08046110007' },
                emergency: { label: 'Emergency', number: '112', url: 'tel:112' },
            },
        })
    } catch (e) { next(e) }
})

/**
 * GET /safety/handoff/:id
 * Admin-only review endpoint — currently returns 403 for all non-service-role calls.
 * To be wired to admin UI in a future task.
 */
router.get('/handoff/:id', (_req, res) => {
    res.status(403).json({ error: 'Restricted to admin users' })
})

export default router
