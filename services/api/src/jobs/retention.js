/**
 * Data retention job — GS-057
 *
 * Run via Cloud Scheduler (POST /jobs/retention) or CLI: node retention.js
 *
 * Phases:
 *   1. Soft-delete sessions older than RETENTION_DAYS (default 365)
 *   2. Hard-delete users who requested deletion > DELETION_GRACE_DAYS (default 30) ago
 *   3. Export: generate a structured JSON archive of all a user's data
 */

import { pool } from '../db/pool.js'
import { logAudit } from '../lib/audit.js'
import { logger } from '../lib/logger.js'

const RETENTION_DAYS = parseInt(process.env.RETENTION_DAYS ?? '365', 10)
const DELETION_GRACE_DAYS = parseInt(process.env.DELETION_GRACE_DAYS ?? '30', 10)

// ─── Phase 1: Soft-delete aged sessions ─────────────────────────────────────────
export async function runRetentionSweep() {
    logger.info('[retention] Phase 1: soft-deleting sessions', { retentionDays: RETENTION_DAYS })

    const { rowCount } = await pool.query(
        `UPDATE sessions
        SET deleted_at = NOW()
      WHERE created_at < NOW() - INTERVAL '${RETENTION_DAYS} days'
        AND deleted_at IS NULL`
    )
    logger.info('[retention] Sessions soft-deleted', { count: rowCount })
    return { sessionsSoftDeleted: rowCount }
}

// ─── Phase 2: Hard-delete users past grace period ───────────────────────────────
export async function runDeletionSweep() {
    logger.info('[retention] Phase 2: hard-deleting users past grace period')

    // Users who marked deletion_requested_at and grace period has elapsed
    const { rows: candidates } = await pool.query(
        `SELECT uid FROM users
      WHERE deletion_requested_at IS NOT NULL
        AND deletion_requested_at < NOW() - INTERVAL '${DELETION_GRACE_DAYS} days'`
    )

    let deleted = 0
    for (const { uid } of candidates) {
        try {
            // Cascading deletes handle sessions, messages, bookings, memory, etc.
            await pool.query(`DELETE FROM users WHERE uid = $1`, [uid])
            await logAudit({ uid: 'system', action: 'user.hard_deleted', resourceType: 'user', resourceId: uid })
            deleted++
        } catch (err) {
            logger.error('[retention] Hard delete failed', { uid: '[REDACTED]', error: err.message })
        }
    }
    logger.info('[retention] Users hard-deleted', { count: deleted })
    return { usersHardDeleted: deleted }
}

// ─── Phase 3: User data export ──────────────────────────────────────────────────
/**
 * Generate a structured JSON archive of all data associated with a user.
 * Used by POST /users/me/export.
 * Returns a portable object — caller decides where to store it.
 */
export async function generateUserExport(uid) {
    logger.info('[retention] Generating data export')

    const [
        { rows: [user] },
        { rows: sessions },
        { rows: bookings },
        { rows: memory },
        { rows: subscriptions },
    ] = await Promise.all([
        pool.query(`SELECT uid, created_at, updated_at FROM users WHERE uid = $1`, [uid]),
        pool.query(
            `SELECT id, title, created_at FROM sessions WHERE user_uid = $1 AND deleted_at IS NULL ORDER BY created_at DESC`,
            [uid]
        ),
        pool.query(
            `SELECT id, doctor_uid, status, created_at FROM bookings WHERE user_uid = $1 ORDER BY created_at DESC`,
            [uid]
        ),
        pool.query(`SELECT preferences, updated_at FROM user_memory WHERE uid = $1`, [uid]),
        pool.query(`SELECT tier_id, status, period_start, period_end FROM user_subscriptions WHERE uid = $1`, [uid]),
    ])

    await logAudit({ uid, action: 'data.export_generated', resourceType: 'user', resourceId: uid })

    return {
        exportedAt: new Date().toISOString(),
        schemaVersion: '1.0',
        user: user ?? null,
        sessions: sessions,
        bookings: bookings,
        memory: memory[0] ?? null,
        subscription: subscriptions[0] ?? null,
        notice: 'Message content is not included in exports per our privacy policy.',
    }
}

// ─── CLI entrypoint ──────────────────────────────────────────────────────────────
if (process.argv[1].endsWith('retention.js')) {
    ; (async () => {
        logger.info('[retention] Manual run started')
        const r1 = await runRetentionSweep()
        const r2 = await runDeletionSweep()
        logger.info('[retention] Complete', { ...r1, ...r2 })
        process.exit(0)
    })().catch((e) => { logger.error('[retention] Fatal', { error: e.message }); process.exit(1) })
}
