/**
 * GS-062 — Model Evaluation Dashboard (admin-only)
 *
 * GET /admin/eval/summary       — aggregate escalation stats
 * GET /admin/eval/classifier    — time-series by risk level  ?from=&to=
 * GET /admin/eval/export        — CSV export  ?format=csv
 *
 * Queries handoff_log and audit_log — no new schema needed.
 */
import express from 'express'
import { pool } from '../db/pool.js'
import { requireAuth } from '../middleware/requireAuth.js'
import { requireRole } from '../middleware/requireRole.js'
import { strictLimiter } from '../lib/rateLimits.js'

const router = express.Router()
const guard = [requireAuth, requireRole('admin'), strictLimiter]

// ── GET /admin/eval/summary ───────────────────────────────────────────────────
router.get('/eval/summary', ...guard, async (_req, res) => {
    const [escalations, handoffs, total] = await Promise.all([
        pool.query(
            `SELECT risk_level, COUNT(*) AS count
       FROM handoff_log
       GROUP BY risk_level`
        ),
        pool.query(
            `SELECT COUNT(*) AS count FROM handoff_log WHERE handoff_required = true`
        ),
        pool.query(
            `SELECT COUNT(*) AS count FROM handoff_log`
        ),
    ])

    const byLevel = Object.fromEntries(
        escalations.rows.map(r => [r.risk_level, parseInt(r.count)])
    )
    const totalCount = parseInt(total.rows[0].count)
    const handoffCount = parseInt(handoffs.rows[0].count)

    res.json({
        totalClassified: totalCount,
        handoffRate: totalCount ? (handoffCount / totalCount * 100).toFixed(1) + '%' : '0%',
        byRiskLevel: byLevel,
        // False positive rate is computed offline from manual review — tracked separately
        manualReviewNote: 'False positive rate requires manual labelling. See /admin/reports for flagged cases.',
    })
})

// ── GET /admin/eval/classifier — time-series ──────────────────────────────────
router.get('/eval/classifier', ...guard, async (req, res) => {
    const from = req.query.from ?? new Date(Date.now() - 7 * 86400_000).toISOString()
    const to = req.query.to ?? new Date().toISOString()

    const { rows } = await pool.query(
        `SELECT
       DATE_TRUNC('day', created_at) AS day,
       risk_level,
       COUNT(*) AS count
     FROM handoff_log
     WHERE created_at BETWEEN $1 AND $2
     GROUP BY day, risk_level
     ORDER BY day ASC`,
        [from, to]
    )

    res.json({ from, to, dataPoints: rows })
})

// ── GET /admin/eval/export — CSV ──────────────────────────────────────────────
router.get('/eval/export', ...guard, async (req, res) => {
    const format = req.query.format ?? 'json'
    const { rows } = await pool.query(
        `SELECT
       id,
       uid_hash,
       risk_level,
       handoff_required,
       outcome,
       created_at
     FROM handoff_log
     ORDER BY created_at DESC
     LIMIT 10000`  // cap at 10k rows
    )

    if (format === 'csv') {
        const header = 'id,uid_hash,risk_level,handoff_required,outcome,created_at\n'
        const body = rows.map(r =>
            `${r.id},${r.uid_hash},${r.risk_level},${r.handoff_required},${r.outcome ?? ''},${r.created_at}`
        ).join('\n')
        res.set('Content-Type', 'text/csv')
        res.set('Content-Disposition', `attachment; filename="classifier-export-${Date.now()}.csv"`)
        return res.send(header + body)
    }

    res.json({ rows, exportedAt: new Date().toISOString() })
})

export default router
