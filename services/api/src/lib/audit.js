import { pool } from '../db/pool.js'
import { createHash } from 'crypto'

/**
 * Write an immutable audit event to audit_log.
 * Keep metadata minimal — avoid raw PII.
 *
 * @param {object} params
 * @param {string|null} params.uid          - Firebase UID of the actor (null for system)
 * @param {string}      params.action       - Dot-namespaced action, e.g. 'user.delete'
 * @param {string}      [params.resourceType] - e.g. 'user', 'session'
 * @param {string}      [params.resourceId]   - ID of the affected resource
 * @param {string}      [params.ip]           - Raw IP (will be SHA-256 hashed before storage)
 * @param {object}      [params.metadata]     - Minimal extra context (no raw PII)
 */
export async function logAudit({ uid, action, resourceType, resourceId, ip, metadata } = {}) {
    try {
        const ipHash = ip ? createHash('sha256').update(ip).digest('hex') : null
        await pool.query(
            `INSERT INTO audit_log (actor_uid, action, resource_type, resource_id, ip_hash, metadata)
       VALUES ($1, $2, $3, $4, $5, $6)`,
            [uid ?? null, action, resourceType ?? null, resourceId ?? null, ipHash, metadata ? JSON.stringify(metadata) : null]
        )
    } catch (e) {
        // Audit failures must never crash the main request — log and continue
        console.error('[audit] Failed to write audit log:', e.message)
    }
}

/**
 * Convenience wrappers for common audit events.
 */
export const AuditActions = {
    USER_CREATED: 'user.created',
    USER_DELETED: 'user.deleted',
    CONSENT_UPDATED: 'consent.updated',
    SESSION_DELETED: 'session.deleted',
    ALL_SESSIONS_DELETED: 'session.all_deleted',
    DATA_EXPORT: 'data.export_requested',
    SAFETY_ESCALATION: 'safety.escalated',
    LOGIN: 'auth.login',
    LOGOUT: 'auth.logout',
}
