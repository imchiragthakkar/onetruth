/**
 * GS-061 — Support + Moderation Workflows
 *
 * POST /reports              — user submits a report (auth required)
 * GET  /admin/reports        — paginated review queue (admin)
 * PATCH /admin/reports/:id   — update status + note (admin)
 */
import express from 'express'
import { pool } from '../db/pool.js'
import { requireAuth } from '../middleware/requireAuth.js'
import { requireRole } from '../middleware/requireRole.js'
import { logAudit, AuditActions } from '../lib/audit.js'
import { logger } from '../lib/logger.js'
import { strictLimiter } from '../lib/rateLimits.js'

const router = express.Router()

// ── POST /reports ─────────────────────────────────────────────────────────────
router.post('/', requireAuth, async (req, res) => {
    const { session_id, category, description } = req.body

    const VALID_CATEGORIES = [
        'harmful_content', 'inappropriate_behavior',
        'technical_issue', 'billing', 'privacy', 'other',
    ]

    if (!category || !VALID_CATEGORIES.includes(category)) {
        return res.status(400).json({ error: 'Invalid category', valid: VALID_CATEGORIES })
    }
    if (!description || description.trim().length < 10) {
        return res.status(400).json({ error: 'description must be at least 10 characters' })
    }
    if (description.length > 2000) {
        return res.status(400).json({ error: 'description exceeds 2000 characters' })
    }

    // Optionally validate session ownership
    if (session_id) {
        const { rows: [session] } = await pool.query(
            'SELECT id FROM sessions WHERE id = $1 AND user_uid = $2',
            [session_id, req.uid]
        )
        if (!session) return res.status(404).json({ error: 'Session not found or not yours' })
    }

    const { rows: [report] } = await pool.query(
        `INSERT INTO reports (uid, session_id, category, description)
     VALUES ($1, $2, $3, $4)
     RETURNING id, category, status, created_at`,
        [req.uid, session_id ?? null, category, description.trim()]
    )

    await logAudit({ action: 'report.created', uid: req.uid, meta: { reportId: report.id, category } })

    logger.info('report.created', { reportId: report.id, uid: req.uid, category })
    res.status(201).json({ message: 'Report submitted. Our team will review it.', report })
})

// ── GET /admin/reports — paginated moderation queue ───────────────────────────
router.get('/admin/reports', requireAuth, requireRole('admin'), strictLimiter, async (req, res) => {
    const status = req.query.status ?? 'open'
    const page = Math.max(1, parseInt(req.query.page ?? '1', 10))
    const limit = Math.min(50, parseInt(req.query.limit ?? '20', 10))
    const offset = (page - 1) * limit

    const { rows: reports } = await pool.query(
        `SELECT id, uid, category, status, assigned_to, created_at
     FROM reports
     WHERE ($1 = 'all' OR status = $1)
     ORDER BY created_at DESC
     LIMIT $2 OFFSET $3`,
        [status, limit, offset]
    )

    const { rows: [{ count }] } = await pool.query(
        `SELECT COUNT(*) FROM reports WHERE ($1 = 'all' OR status = $1)`,
        [status]
    )

    res.json({ reports, total: parseInt(count), page, limit })
})

// ── PATCH /admin/reports/:id — update status ──────────────────────────────────
router.patch('/admin/reports/:id', requireAuth, requireRole('admin'), strictLimiter, async (req, res) => {
    const { id } = req.params
    const { status, response_note, assigned_to } = req.body

    const VALID_STATUSES = ['open', 'under_review', 'resolved', 'dismissed']
    if (status && !VALID_STATUSES.includes(status)) {
        return res.status(400).json({ error: 'Invalid status' })
    }

    const { rows: [report] } = await pool.query(
        `UPDATE reports
     SET status        = COALESCE($1, status),
         response_note = COALESCE($2, response_note),
         assigned_to   = COALESCE($3, assigned_to),
         resolved_at   = CASE WHEN $1 IN ('resolved', 'dismissed') THEN NOW() ELSE resolved_at END
     WHERE id = $4
     RETURNING id, status, category, assigned_to, resolved_at`,
        [status ?? null, response_note ?? null, assigned_to ?? null, id]
    )

    if (!report) return res.status(404).json({ error: 'Report not found' })

    await logAudit({
        action: 'report.updated',
        uid: req.uid,
        meta: { reportId: id, newStatus: status },
    })

    res.json({ report })
})

export default router
