import express from 'express'
import { requireAuth } from '../middleware/requireAuth.js'
import { pool } from '../db/pool.js'
import { logAudit, AuditActions } from '../lib/audit.js'

const router = express.Router()
router.use(requireAuth)

// ─── GET /sessions ─────────────────────────────────────────────────────────
/**
 * List sessions for the authenticated user.
 * Supports keyset pagination via ?cursor=<session_id>&limit=<n>
 */
router.get('/', async (req, res, next) => {
    try {
        const limit = Math.min(parseInt(req.query.limit) || 20, 100)
        const cursor = req.query.cursor || null

        let query, params
        if (cursor) {
            // Keyset: sessions created before (older than) the cursor session
            query = `
        SELECT s.id, s.category, s.summary, s.root_cause, s.actions,
               s.message_count, s.created_at
          FROM sessions s
         WHERE s.uid = $1
           AND s.created_at < (SELECT created_at FROM sessions WHERE id = $2 AND uid = $1)
         ORDER BY s.created_at DESC
         LIMIT $3`
            params = [req.uid, cursor, limit + 1]
        } else {
            query = `
        SELECT id, category, summary, root_cause, actions, message_count, created_at
          FROM sessions
         WHERE uid = $1
         ORDER BY created_at DESC
         LIMIT $2`
            params = [req.uid, limit + 1]
        }

        const { rows } = await pool.query(query, params)
        const hasMore = rows.length > limit
        const sessions = hasMore ? rows.slice(0, limit) : rows
        const nextCursor = hasMore ? sessions[sessions.length - 1].id : null

        res.json({ sessions, nextCursor, hasMore })
    } catch (e) { next(e) }
})

// ─── POST /sessions ────────────────────────────────────────────────────────
router.post('/', async (req, res, next) => {
    const { category } = req.body
    const allowed = ['career', 'emotional', 'relationships', 'purpose']
    if (!allowed.includes(category)) {
        return res.status(400).json({ error: 'Invalid category', allowed })
    }
    try {
        const { rows: [session] } = await pool.query(
            `INSERT INTO sessions (uid, category) VALUES ($1, $2)
         RETURNING id, category, message_count, created_at`,
            [req.uid, category]
        )
        res.status(201).json({ session })
    } catch (e) { next(e) }
})

// ─── GET /sessions/:id ─────────────────────────────────────────────────────
router.get('/:id', async (req, res, next) => {
    try {
        const { rows: [session] } = await pool.query(
            `SELECT * FROM sessions WHERE id = $1 AND uid = $2`, [req.params.id, req.uid]
        )
        if (!session) return res.status(404).json({ error: 'Session not found' })
        res.json({ session })
    } catch (e) { next(e) }
})

// ─── GET /sessions/:id/messages ────────────────────────────────────────────
/**
 * Paginated message list for a session.
 * ?after=<message_id>&limit=<n>  (keyset, ascending order)
 */
router.get('/:id/messages', async (req, res, next) => {
    try {
        // Ownership check
        const { rows: [session] } = await pool.query(
            `SELECT id FROM sessions WHERE id = $1 AND uid = $2`, [req.params.id, req.uid]
        )
        if (!session) return res.status(404).json({ error: 'Session not found' })

        const limit = Math.min(parseInt(req.query.limit) || 50, 100)
        const after = req.query.after || null

        let query, params
        if (after) {
            query = `
        SELECT id, role, content, why_asking, created_at
          FROM messages
         WHERE session_id = $1
           AND (created_at, id) > (
                 SELECT created_at, id FROM messages WHERE id = $2 AND session_id = $1
               )
         ORDER BY created_at ASC, id ASC
         LIMIT $3`
            params = [req.params.id, after, limit + 1]
        } else {
            query = `
        SELECT id, role, content, why_asking, created_at
          FROM messages
         WHERE session_id = $1
         ORDER BY created_at ASC, id ASC
         LIMIT $2`
            params = [req.params.id, limit + 1]
        }

        const { rows } = await pool.query(query, params)
        const hasMore = rows.length > limit
        const messages = hasMore ? rows.slice(0, limit) : rows
        const nextCursor = hasMore ? messages[messages.length - 1].id : null

        res.json({ messages, nextCursor, hasMore })
    } catch (e) { next(e) }
})

// ─── DELETE /sessions/:id ──────────────────────────────────────────────────
router.delete('/:id', async (req, res, next) => {
    try {
        const { rowCount } = await pool.query(
            `DELETE FROM sessions WHERE id = $1 AND uid = $2`, [req.params.id, req.uid]
        )
        if (!rowCount) return res.status(404).json({ error: 'Session not found' })
        await logAudit({
            uid: req.uid, action: AuditActions.SESSION_DELETED,
            resourceType: 'session', resourceId: req.params.id, ip: req.ip,
        })
        res.status(204).end()
    } catch (e) { next(e) }
})

// ─── POST /sessions/:id/messages ───────────────────────────────────────────
router.post('/:id/messages', async (req, res, next) => {
    const { role, content, whyAsking } = req.body
    if (!['user', 'ai'].includes(role) || typeof content !== 'string') {
        return res.status(400).json({ error: 'role must be user|ai and content must be a string' })
    }
    try {
        const { rows: [session] } = await pool.query(
            `SELECT id FROM sessions WHERE id = $1 AND uid = $2`, [req.params.id, req.uid]
        )
        if (!session) return res.status(404).json({ error: 'Session not found' })

        const { rows: [msg] } = await pool.query(
            `INSERT INTO messages (session_id, role, content, why_asking)
         VALUES ($1, $2, $3, $4)
         RETURNING id, role, content, why_asking, created_at`,
            [req.params.id, role, content, whyAsking ?? null]
        )
        res.status(201).json({ message: msg })
    } catch (e) { next(e) }
})

// ─── POST /sessions/:id/summarise (GS-031) ─────────────────────────────────
/**
 * Generate and store an end-of-session summary.
 * In production this calls Gemini; currently returns a structured stub.
 * The summary is upserted into the insights table.
 */
router.post('/:id/summarise', async (req, res, next) => {
    try {
        const { rows: [session] } = await pool.query(
            `SELECT id, category FROM sessions WHERE id = $1 AND uid = $2`,
            [req.params.id, req.uid]
        )
        if (!session) return res.status(404).json({ error: 'Session not found' })

        // Fetch the last 20 messages for the summary
        const { rows: messages } = await pool.query(
            `SELECT role, content FROM messages WHERE session_id = $1 ORDER BY created_at ASC LIMIT 20`,
            [req.params.id]
        )

        // Stub: in production, call Gemini with buildSummaryPrompt + parse response
        // For now, return a placeholder that is stored to insights
        const summaryData = {
            summary: `Session summary for category: ${session.category}`,
            root_cause: 'To be determined by AI',
            practical_step: '', psychological_view: '', spiritual_view: '', routine_suggestion: '',
            actions: [],
            ai_model: 'stub',
            ladder_stage: 'next_step',
        }

        const { rows: [insight] } = await pool.query(
            `INSERT INTO insights (uid, session_id, summary, root_cause, practical_step, psychological_view,
                                   spiritual_view, routine_suggestion, actions, ai_model, ladder_stage)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
             ON CONFLICT (session_id)
             DO UPDATE SET
               summary = EXCLUDED.summary, root_cause = EXCLUDED.root_cause,
               ai_model = EXCLUDED.ai_model, updated_at = NOW()
             RETURNING id, summary, root_cause, created_at`,
            [req.uid, req.params.id, summaryData.summary, summaryData.root_cause,
            summaryData.practical_step, summaryData.psychological_view, summaryData.spiritual_view,
            summaryData.routine_suggestion, summaryData.actions, summaryData.ai_model, summaryData.ladder_stage]
        )

        res.status(201).json({ insight, messageCount: messages.length })
    } catch (e) { next(e) }
})

// ─── PATCH /sessions/:id/title (GS-031) ─────────────────────────────────────
/**
 * Allow user to rename a session. Updates the summary field as a title proxy
 * (sessions table has no dedicated title column yet — uses summary prefix).
 * Body: { title }
 */
router.patch('/:id/title', async (req, res, next) => {
    try {
        const { title } = req.body
        if (!title || typeof title !== 'string' || title.length > 120) {
            return res.status(400).json({ error: 'title must be a non-empty string ≤ 120 chars' })
        }
        const { rowCount } = await pool.query(
            `UPDATE sessions SET summary = $1 WHERE id = $2 AND uid = $3`,
            [title.trim(), req.params.id, req.uid]
        )
        if (!rowCount) return res.status(404).json({ error: 'Session not found' })
        res.json({ updated: true, title: title.trim() })
    } catch (e) { next(e) }
})

export default router
