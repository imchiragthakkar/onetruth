import express from 'express'
import crypto from 'node:crypto'
import { requireAuth } from '../middleware/requireAuth.js'
import { pool } from '../db/pool.js'

const router = express.Router()
router.use(requireAuth)

/** Token TTL: 2 hours from now */
const TOKEN_TTL_MS = 2 * 60 * 60 * 1000

/**
 * Generate a time-limited room token.
 * In production: call Daily.co / Jitsi / Agora SDK.
 * Stub: returns signed JWT-like hex token with expiry embedded.
 */
function generateRoomToken(bookingId, role /* 'doctor'|'user' */) {
    const expires = Date.now() + TOKEN_TTL_MS
    const payload = JSON.stringify({ bookingId, role, expires })
    const secret = process.env.CONSULT_TOKEN_SECRET ?? 'dev-secret-change-me'
    const sig = crypto.createHmac('sha256', secret).update(payload).digest('hex')
    return Buffer.from(JSON.stringify({ payload, sig })).toString('base64url')
}

/**
 * Build a room URL for the given provider.
 * Stub: real implementation calls provider API (Daily.co rooms.create, etc.)
 */
function buildRoomUrl(provider, bookingId) {
    const slug = crypto.createHash('sha256').update(bookingId).digest('hex').slice(0, 16)
    switch (provider) {
        case 'daily': return `https://gurusahayak.daily.co/${slug}`
        case 'jitsi': return `https://meet.jit.si/gurusahayak-${slug}`
        case 'agora': return `https://gurusahayak.app/room/${slug}`
        default: return `https://gurusahayak.app/room/${slug}`
    }
}

// ─── POST /consult/:bookingId/start ─────────────────────────────────────────────
/**
 * Generate (or return existing) consult session for a booking.
 * Both doctor and user can call this; they receive different tokens.
 * Tokens are time-limited (2 hours).
 */
router.post('/:bookingId/start', async (req, res, next) => {
    try {
        const { bookingId } = req.params
        const provider = req.body.provider ?? 'daily'

        if (!['daily', 'jitsi', 'agora'].includes(provider))
            return res.status(400).json({ error: 'provider must be daily, jitsi, or agora' })

        // Verify caller is a participant
        const { rows: [booking] } = await pool.query(
            `SELECT id, user_uid, doctor_uid, status
         FROM bookings
        WHERE id = $1 AND (user_uid = $2 OR doctor_uid = $2)`,
            [bookingId, req.uid]
        )
        if (!booking) return res.status(404).json({ error: 'Booking not found or you are not a participant' })
        if (!['confirmed', 'completed'].includes(booking.status))
            return res.status(409).json({ error: `Cannot start consult for booking with status "${booking.status}"` })

        const isDoctor = booking.doctor_uid === req.uid
        const role = isDoctor ? 'doctor' : 'user'
        const token = generateRoomToken(bookingId, role)
        const tokenExpiresAt = new Date(Date.now() + TOKEN_TTL_MS)

        // Upsert consult session
        const { rows: [session] } = await pool.query(
            `INSERT INTO consult_sessions (booking_id, provider, room_url, room_token, token_expires_at, doctor_token)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (booking_id) DO UPDATE
         SET room_token = EXCLUDED.room_token,
             token_expires_at = EXCLUDED.token_expires_at,
             doctor_token = CASE
               WHEN $6 IS NOT NULL THEN EXCLUDED.doctor_token
               ELSE consult_sessions.doctor_token
             END,
             started_at = COALESCE(consult_sessions.started_at, NOW())
       RETURNING id, booking_id, provider, room_url, token_expires_at, started_at`,
            [
                bookingId, provider,
                buildRoomUrl(provider, bookingId),
                isDoctor ? null : token,        // user token
                tokenExpiresAt,
                isDoctor ? token : null,        // doctor token
            ]
        )

        res.json({
            session,
            token,
            tokenExpiresAt,
            roomUrl: session.room_url,
        })
    } catch (e) { next(e) }
})

// ─── GET /consult/:bookingId ─────────────────────────────────────────────────────
/**
 * Get consult session info for a booking participant.
 * Expired tokens are rejected.
 */
router.get('/:bookingId', async (req, res, next) => {
    try {
        const { rows: [booking] } = await pool.query(
            `SELECT id, user_uid, doctor_uid FROM bookings
        WHERE id = $1 AND (user_uid = $2 OR doctor_uid = $2)`,
            [req.params.bookingId, req.uid]
        )
        if (!booking) return res.status(404).json({ error: 'Booking not found or you are not a participant' })

        const { rows: [session] } = await pool.query(
            `SELECT id, booking_id, provider, room_url, token_expires_at, started_at, ended_at
         FROM consult_sessions WHERE booking_id = $1`,
            [req.params.bookingId]
        )
        if (!session) return res.status(404).json({ error: 'Consult session not yet started' })

        if (session.token_expires_at && new Date(session.token_expires_at) < new Date())
            return res.status(410).json({ error: 'Session token has expired — call POST /consult/:bookingId/start to refresh' })

        res.json({ session })
    } catch (e) { next(e) }
})

export default router
