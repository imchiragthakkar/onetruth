import express from 'express'
import { requireAuth } from '../middleware/requireAuth.js'
import { pool } from '../db/pool.js'

const router = express.Router()
router.use(requireAuth)

/**
 * GET /memory/me
 * Returns all memory entries for the authenticated user.
 */
router.get('/me', async (req, res, next) => {
    try {
        const { rows } = await pool.query(
            `SELECT id, key, value, source, created_at, expires_at
         FROM user_memory
        WHERE uid = $1
          AND (expires_at IS NULL OR expires_at > NOW())
        ORDER BY key ASC`,
            [req.uid]
        )
        res.json({ memory: rows })
    } catch (e) { next(e) }
})

/**
 * PUT /memory/me
 * Upsert a single memory entry (AI-extracted or user-provided).
 * Body: { key, value, source? }
 */
router.put('/me', async (req, res, next) => {
    try {
        const { key, value, source = 'ai' } = req.body
        if (!key || typeof key !== 'string' || !value || typeof value !== 'string') {
            return res.status(400).json({ error: 'key and value are required strings' })
        }
        if (!['ai', 'user'].includes(source)) {
            return res.status(400).json({ error: 'source must be "ai" or "user"' })
        }
        // Non-sensitive preference / goal only — keep short
        if (value.length > 500) {
            return res.status(400).json({ error: 'value must be ≤ 500 characters' })
        }

        const { rows } = await pool.query(
            `INSERT INTO user_memory (uid, key, value, source)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (uid, key) DO UPDATE SET value = EXCLUDED.value, source = EXCLUDED.source
       RETURNING id, key, value, source, created_at`,
            [req.uid, key.slice(0, 64), value, source]
        )
        res.json({ entry: rows[0] })
    } catch (e) { next(e) }
})

/**
 * DELETE /memory/me
 * Wipes all memory entries for the authenticated user.
 * Called automatically when memoryEnabled is set to false.
 */
router.delete('/me', async (req, res, next) => {
    try {
        await pool.query(`DELETE FROM user_memory WHERE uid = $1`, [req.uid])
        res.json({ deleted: true })
    } catch (e) { next(e) }
})

export default router
