import express from 'express'
import { requireAuth } from '../middleware/requireAuth.js'
import { pool } from '../db/pool.js'

const router = express.Router()
router.use(requireAuth)

// ─── GET /insights ─────────────────────────────────────────────────────────
/**
 * List insights for the authenticated user (uid-scoped, paginated).
 * ?cursor=<insight_id>&limit=<n>
 */
router.get('/', async (req, res, next) => {
    try {
        const limit = Math.min(parseInt(req.query.limit) || 20, 100)
        const cursor = req.query.cursor || null

        let query, params
        if (cursor) {
            query = `
        SELECT id, session_id, summary, root_cause, practical_step,
               psychological_view, spiritual_view, routine_suggestion,
               actions, ladder_stage, created_at
          FROM insights
         WHERE uid = $1
           AND created_at < (SELECT created_at FROM insights WHERE id = $2 AND uid = $1)
         ORDER BY created_at DESC
         LIMIT $3`
            params = [req.uid, cursor, limit + 1]
        } else {
            query = `
        SELECT id, session_id, summary, root_cause, practical_step,
               psychological_view, spiritual_view, routine_suggestion,
               actions, ladder_stage, created_at
          FROM insights
         WHERE uid = $1
         ORDER BY created_at DESC
         LIMIT $2`
            params = [req.uid, limit + 1]
        }

        const { rows } = await pool.query(query, params)
        const hasMore = rows.length > limit
        const insights = hasMore ? rows.slice(0, limit) : rows
        const nextCursor = hasMore ? insights[insights.length - 1].id : null

        res.json({ insights, nextCursor, hasMore })
    } catch (e) { next(e) }
})

// ─── GET /insights/:id ─────────────────────────────────────────────────────
router.get('/:id', async (req, res, next) => {
    try {
        const { rows: [insight] } = await pool.query(
            `SELECT * FROM insights WHERE id = $1 AND uid = $2`, [req.params.id, req.uid]
        )
        if (!insight) return res.status(404).json({ error: 'Insight not found' })
        res.json({ insight })
    } catch (e) { next(e) }
})

// ─── POST /insights ────────────────────────────────────────────────────────
/**
 * Create or upsert an insight for a session.
 * Body: { sessionId, summary, rootCause, practicalStep, psychologicalView,
 *         spiritualView, routineSuggestion, actions, ladderStage, aiModel }
 */
router.post('/', async (req, res, next) => {
    const {
        sessionId, summary, rootCause,
        practicalStep, psychologicalView, spiritualView, routineSuggestion,
        actions = [], ladderStage, aiModel,
    } = req.body

    if (!sessionId) return res.status(400).json({ error: 'sessionId is required' })

    try {
        // Verify session ownership
        const { rows: [session] } = await pool.query(
            `SELECT id FROM sessions WHERE id = $1 AND uid = $2`, [sessionId, req.uid]
        )
        if (!session) return res.status(404).json({ error: 'Session not found' })

        // Upsert: one insight per session
        const { rows: [insight] } = await pool.query(
            `INSERT INTO insights
         (session_id, uid, summary, root_cause, practical_step, psychological_view,
          spiritual_view, routine_suggestion, actions, ladder_stage, ai_model)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
       ON CONFLICT (session_id) DO UPDATE SET
         summary             = EXCLUDED.summary,
         root_cause          = EXCLUDED.root_cause,
         practical_step      = EXCLUDED.practical_step,
         psychological_view  = EXCLUDED.psychological_view,
         spiritual_view      = EXCLUDED.spiritual_view,
         routine_suggestion  = EXCLUDED.routine_suggestion,
         actions             = EXCLUDED.actions,
         ladder_stage        = EXCLUDED.ladder_stage,
         ai_model            = EXCLUDED.ai_model,
         updated_at          = NOW()
       RETURNING *`,
            [sessionId, req.uid, summary, rootCause, practicalStep, psychologicalView,
                spiritualView, routineSuggestion, actions, ladderStage, aiModel]
        )
        res.status(201).json({ insight })
    } catch (e) { next(e) }
})

// ─── DELETE /insights/:id ──────────────────────────────────────────────────
router.delete('/:id', async (req, res, next) => {
    try {
        const { rowCount } = await pool.query(
            `DELETE FROM insights WHERE id = $1 AND uid = $2`, [req.params.id, req.uid]
        )
        if (!rowCount) return res.status(404).json({ error: 'Insight not found' })
        res.status(204).end()
    } catch (e) { next(e) }
})

export default router
