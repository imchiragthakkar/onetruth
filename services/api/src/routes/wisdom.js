import express from 'express'
import { pool } from '../db/pool.js'

const router = express.Router()

/**
 * GET /wisdom
 * Returns approved wisdom content. No auth required.
 * Query params: ?tags=vedanta,grief&sourceType=psychology&limit=5
 */
router.get('/', async (req, res, next) => {
    try {
        const limit = Math.min(parseInt(req.query.limit ?? '5', 10), 20)
        const sourceType = req.query.sourceType ?? null
        const rawTags = req.query.tags

        const tags = rawTags
            ? rawTags.split(',').map((t) => t.trim().toLowerCase()).filter(Boolean)
            : null

        let query = `SELECT id, source_type, title, body, tags FROM wisdom_content WHERE approved = TRUE`
        const vals = []

        if (sourceType) {
            vals.push(sourceType)
            query += ` AND source_type = $${vals.length}`
        }

        if (tags && tags.length > 0) {
            vals.push(tags)
            query += ` AND tags && $${vals.length}::text[]`   // overlap operator
        }

        vals.push(limit)
        query += ` ORDER BY RANDOM() LIMIT $${vals.length}`

        const { rows } = await pool.query(query, vals)
        res.json({ content: rows })
    } catch (e) { next(e) }
})

/**
 * POST /wisdom
 * Admin-only content ingestion. Returns 501 until admin UI is built.
 */
router.post('/', (_req, res) => {
    res.status(501).json({ error: 'Content ingestion not yet available — use admin panel' })
})

export default router
