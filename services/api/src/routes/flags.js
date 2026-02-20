import express from 'express'
import { pool } from '../db/pool.js'

const router = express.Router()

// In-memory cache for flags
let cache = null
let cacheUntil = 0
const TTL_MS = 60_000  // 60 seconds

/**
 * GET /flags
 * Returns all enabled feature flags. No auth required.
 * Response is cached in-process for TTL_MS ms to avoid DB hammering.
 */
router.get('/', async (req, res, next) => {
    try {
        const now = Date.now()
        if (cache && now < cacheUntil) {
            return res.json({ flags: cache, cached: true })
        }

        const { rows } = await pool.query(
            `SELECT key, value, enabled FROM feature_flags WHERE enabled = TRUE ORDER BY key`
        )

        // Shape: { key: parsedValue, ... }
        const flags = {}
        for (const row of rows) {
            try { flags[row.key] = JSON.parse(row.value) }
            catch { flags[row.key] = row.value }
        }

        cache = flags
        cacheUntil = now + TTL_MS
        res.json({ flags, cached: false })
    } catch (e) { next(e) }
})

export default router
