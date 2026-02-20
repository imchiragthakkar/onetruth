import express from 'express'
import { requireAuth } from '../middleware/requireAuth.js'
import { pool } from '../db/pool.js'
import { getEntitlements } from '../lib/entitlements.js'
import { logAudit, AuditActions } from '../lib/audit.js'

const router = express.Router()
router.use(requireAuth)

// ─── POST /bookings ─────────────────────────────────────────────────────────────
/**
 * Create a booking.
 * Body: { slotId, doctorUid, sessionId?, reason? }
 *
 * GS-047: Server-side risk gate — if reason text is flagged HIGH risk, the booking
 * is rejected with a 200+crisisRedirect signal (not 4xx, so client can act on it).
 *
 * Entitlement check: bookings_per_month must be > 0 or -1 (unlimited).
 */
router.post('/', async (req, res, next) => {
    try {
        const { slotId, doctorUid, sessionId = null, reason = '' } = req.body

        if (!slotId || !doctorUid)
            return res.status(400).json({ error: 'slotId and doctorUid are required' })

        // ── GS-047: Server-side safety override ──────────────────────────────────
        // Lightweight keyword risk check (full ML classifier is client-side)
        const HIGH_RISK_PATTERNS = [
            /suicid/i, /end my life/i, /kill myself/i,
            /self.?harm/i, /hurt myself/i, /don'?t want to (live|exist)/i,
        ]
        if (reason && HIGH_RISK_PATTERNS.some((re) => re.test(reason))) {
            // Return a structured response so the client can navigate to /crisis
            return res.json({
                crisisRedirect: true,
                message: 'It sounds like you may be going through something serious. Please contact a crisis helpline immediately.',
                resources: [
                    { name: 'iCall', phone: '9152987821' },
                    { name: 'NIMHANS', phone: '08046110007' },
                    { name: 'Vandrevala', phone: '18602662345' },
                    { name: 'Emergency', phone: '112' },
                ],
            })
        }
        // ─────────────────────────────────────────────────────────────────────────

        // ── Entitlement check ────────────────────────────────────────────────────
        const ent = await getEntitlements(req.uid)
        if (ent.bookings_per_month === 0) {
            return res.status(403).json({
                error: 'Upgrade required to book consultations',
                entitlement: 'bookings_per_month',
                upgradeUrl: '/subscriptions/tiers',
            })
        }

        // Check bookings_per_month quota (if not unlimited)
        if (ent.bookings_per_month > 0) {
            const { rows: [{ count }] } = await pool.query(
                `SELECT COUNT(*) FROM bookings
          WHERE user_uid = $1
            AND status NOT IN ('cancelled', 'refunded')
            AND created_at >= date_trunc('month', NOW())`,
                [req.uid]
            )
            if (parseInt(count, 10) >= ent.bookings_per_month) {
                return res.status(403).json({
                    error: `Monthly booking limit reached (${ent.bookings_per_month}/month on your plan)`,
                    entitlement: 'bookings_per_month',
                    upgradeUrl: '/subscriptions/tiers',
                })
            }
        }
        // ─────────────────────────────────────────────────────────────────────────

        // ── Verify slot is open + belongs to this doctor ─────────────────────────
        const { rows: [slot] } = await pool.query(
            `SELECT id, doctor_uid, starts_at, ends_at, status, capacity, booked_count
         FROM doctor_slots
        WHERE id = $1 AND doctor_uid = $2 AND status = 'open'
        FOR UPDATE`,                                              // row-level lock
            [slotId, doctorUid]
        )
        if (!slot) return res.status(409).json({ error: 'Slot is not available' })
        if (slot.booked_count >= slot.capacity) return res.status(409).json({ error: 'Slot is fully booked' })

        // ── Verify doctor is verified + active ───────────────────────────────────
        const { rows: [doc] } = await pool.query(
            `SELECT uid FROM doctor_profiles WHERE uid = $1 AND verification_status = 'verified' AND is_active = TRUE`,
            [doctorUid]
        )
        if (!doc) return res.status(409).json({ error: 'Doctor is not available for bookings' })

        // ── Transactional booking creation ───────────────────────────────────────
        await pool.query('BEGIN')
        try {
            const { rows: [booking] } = await pool.query(
                `INSERT INTO bookings (user_uid, doctor_uid, slot_id, session_id, status)
         VALUES ($1, $2, $3, $4, 'confirmed')
         RETURNING *`,
                [req.uid, doctorUid, slotId, sessionId]
            )

            // Increment booked_count; flip slot status if at capacity
            await pool.query(
                `UPDATE doctor_slots
            SET booked_count = booked_count + 1,
                status = CASE WHEN booked_count + 1 >= capacity THEN 'booked' ELSE status END
          WHERE id = $1`,
                [slotId]
            )

            await pool.query('COMMIT')

            await logAudit({
                uid: req.uid, action: AuditActions.DATA_EXPORT, // TODO: add BOOKING_CREATED action
                resourceType: 'booking', resourceId: booking.id,
                ip: req.ip, metadata: { doctorUid, slotId },
            })

            res.status(201).json({ booking })
        } catch (err) {
            await pool.query('ROLLBACK')
            if (err.code === '23505') return res.status(409).json({ error: 'You have already booked this slot' })
            throw err
        }
    } catch (e) { next(e) }
})

// ─── GET /bookings ──────────────────────────────────────────────────────────────
/**
 * List own bookings (as user). Doctors use GET /doctors/me/appointments.
 * Query: ?status=confirmed&limit=20&cursor=<created_at ISO>
 */
router.get('/', async (req, res, next) => {
    try {
        const limit = Math.min(parseInt(req.query.limit ?? '20', 10), 50)
        const cursor = req.query.cursor ?? null
        const status = req.query.status ?? null

        let q = `SELECT b.*, s.starts_at, s.ends_at
                  FROM bookings b
                  JOIN doctor_slots s ON s.id = b.slot_id
                 WHERE b.user_uid = $1`
        const p = [req.uid]
        let idx = 2

        if (status) { q += ` AND b.status = $${idx++}`; p.push(status) }
        if (cursor) { q += ` AND b.created_at < $${idx++}`; p.push(cursor) }
        p.push(limit)
        q += ` ORDER BY b.created_at DESC LIMIT $${idx}`

        const { rows } = await pool.query(q, p)
        const nextCursor = rows.length === limit ? rows[rows.length - 1].created_at : null
        res.json({ bookings: rows, nextCursor })
    } catch (e) { next(e) }
})

// ─── GET /bookings/:id ──────────────────────────────────────────────────────────
router.get('/:id', async (req, res, next) => {
    try {
        const { rows: [booking] } = await pool.query(
            `SELECT b.*, s.starts_at, s.ends_at
         FROM bookings b
         JOIN doctor_slots s ON s.id = b.slot_id
        WHERE b.id = $1 AND (b.user_uid = $2 OR b.doctor_uid = $2)`,
            [req.params.id, req.uid]
        )
        if (!booking) return res.status(404).json({ error: 'Booking not found' })
        // Strip private notes if caller is user (not doctor)
        if (booking.user_uid === req.uid && booking.doctor_uid !== req.uid) {
            delete booking.notes
        }
        res.json({ booking })
    } catch (e) { next(e) }
})

// ─── PATCH /bookings/:id/cancel ─────────────────────────────────────────────────
/**
 * Body: { reason? }
 * Frees the slot if cancellation is before slot start.
 */
router.patch('/:id/cancel', async (req, res, next) => {
    try {
        const { reason = null } = req.body

        // Fetch booking — must belong to caller (user or doctor)
        const { rows: [booking] } = await pool.query(
            `SELECT * FROM bookings WHERE id = $1 AND (user_uid = $2 OR doctor_uid = $2)`,
            [req.params.id, req.uid]
        )
        if (!booking) return res.status(404).json({ error: 'Booking not found' })
        if (['cancelled', 'completed', 'refunded'].includes(booking.status))
            return res.status(409).json({ error: `Cannot cancel a booking with status "${booking.status}"` })

        const cancelledBy = booking.user_uid === req.uid ? 'user' : 'doctor'

        await pool.query('BEGIN')
        try {
            await pool.query(
                `UPDATE bookings
            SET status = 'cancelled', cancel_reason = $1, cancelled_at = NOW(), cancelled_by = $2
          WHERE id = $3`,
                [reason, cancelledBy, booking.id]
            )
            // Free the slot
            await pool.query(
                `UPDATE doctor_slots
            SET booked_count = GREATEST(booked_count - 1, 0),
                status = 'open'
          WHERE id = $1`,
                [booking.slot_id]
            )
            await pool.query('COMMIT')
        } catch (err) {
            await pool.query('ROLLBACK')
            throw err
        }

        res.json({ message: 'Booking cancelled', cancelledBy })
    } catch (e) { next(e) }
})

// ─── PATCH /bookings/:id/complete ───────────────────────────────────────────────
/**
 * Doctor-only: mark booking as completed.
 */
router.patch('/:id/complete', async (req, res, next) => {
    try {
        const { rows: [booking] } = await pool.query(
            `UPDATE bookings SET status = 'completed'
        WHERE id = $1 AND doctor_uid = $2 AND status = 'confirmed'
        RETURNING id, status, updated_at`,
            [req.params.id, req.uid]
        )
        if (!booking) return res.status(404).json({ error: 'Booking not found or not completable by you' })
        res.json({ booking })
    } catch (e) { next(e) }
})

// ─── POST /bookings/:id/remind ──────────────────────────────────────────────────
/**
 * Stub: trigger booking reminder. Would call notification service in production.
 */
router.post('/:id/remind', async (req, res, next) => {
    try {
        const { rows: [booking] } = await pool.query(
            `UPDATE bookings SET reminder_sent_at = NOW()
        WHERE id = $1 AND (user_uid = $2 OR doctor_uid = $2) AND status = 'confirmed'
        RETURNING id, reminder_sent_at`,
            [req.params.id, req.uid]
        )
        if (!booking) return res.status(404).json({ error: 'Booking not found or not in confirmed state' })
        console.log(`[remind] Reminder triggered for booking ${booking.id}`)
        res.json({ message: 'Reminder sent', reminder_sent_at: booking.reminder_sent_at })
    } catch (e) { next(e) }
})

export default router
