import rateLimit from 'express-rate-limit'
import { logAudit, AuditActions } from './audit.js'

/** Shared handler: log 429 abuse events to audit_log */
function abuseHandler(req, res, next, options) {
    logAudit({
        uid: req.uid ?? null,
        action: 'abuse.rate_limit_exceeded',
        resourceType: 'endpoint',
        resourceId: req.path,
        ip: req.ip,
        metadata: { limiter: options.name ?? 'unknown', method: req.method },
    }).catch(() => { }) // audit failure must not affect response

    res.status(429).json({
        error: 'Too many requests — please slow down.',
        retryAfter: Math.ceil(options.windowMs / 1000),
    })
}

function makeLimiter(opts) {
    return rateLimit({
        windowMs: opts.windowMs,
        max: opts.max,
        standardHeaders: true,
        legacyHeaders: false,
        keyGenerator: (req) => req.uid ?? req.ip, // per-user if authenticated
        handler: abuseHandler,
        ...opts,
    })
}

// ─── Named limiters ──────────────────────────────────────────────────────────────

/**
 * Auth endpoints (login, token refresh): 10 attempts per 15 min
 * Prevents brute-force. Applied to /auth/* (future).
 */
export const authLimiter = makeLimiter({
    name: 'auth',
    windowMs: 15 * 60 * 1000,
    max: 10,
})

/**
 * Chat messages: 30 per minute per user
 * Protects AI inference costs and prevents prompt-flood attacks.
 */
export const chatLimiter = makeLimiter({
    name: 'chat',
    windowMs: 60_000,
    max: 30,
})

/**
 * Booking creation: 5 per minute per user
 * Prevents slot-squatting abuse.
 */
export const bookingLimiter = makeLimiter({
    name: 'booking',
    windowMs: 60_000,
    max: 5,
})

/**
 * Payment order creation: 10 per 5 minutes per user
 */
export const paymentLimiter = makeLimiter({
    name: 'payment',
    windowMs: 5 * 60 * 1000,
    max: 10,
})

/**
 * Strict admin limiter: 20 per hour
 */
export const strictLimiter = makeLimiter({
    name: 'strict',
    windowMs: 60 * 60 * 1000,
    max: 20,
})
