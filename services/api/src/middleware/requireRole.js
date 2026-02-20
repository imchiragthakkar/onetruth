/**
 * RBAC middleware factory — GS-055
 *
 * Usage:
 *   router.post('/verify', requireAuth, requireRole('admin'), handler)
 *   router.get('/appointments', requireAuth, requireRole('doctor'), handler)
 *
 * Role hierarchy (highest → lowest): admin > doctor > user
 *
 * Role is set via Firebase custom claims by POST /admin/set-role.
 * requireAuth must run before requireRole — it attaches req.role.
 */

const ROLE_RANK = { admin: 2, doctor: 1, user: 0 }

/**
 * @param {'admin'|'doctor'|'user'} minRole  - Minimum role required
 * @returns {import('express').RequestHandler}
 */
export function requireRole(minRole) {
    const minRank = ROLE_RANK[minRole]
    if (minRank === undefined) {
        throw new Error(`requireRole: unknown role "${minRole}"`)
    }

    return function roleGate(req, res, next) {
        const role = req.role ?? 'user'
        const rank = ROLE_RANK[role] ?? 0

        if (rank < minRank) {
            return res.status(403).json({
                error: `Forbidden — requires role: ${minRole}`,
                yourRole: role,
            })
        }
        next()
    }
}
