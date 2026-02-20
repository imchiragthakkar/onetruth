import express from 'express'
import { requireAuth } from '../middleware/requireAuth.js'
import { pool } from '../db/pool.js'

const router = express.Router()
router.use(requireAuth)

// ─── GET /doctors/me/appointments ───────────────────────────────────────────────
/**
 * Doctor dashboard: upcoming confirmed appointments, paginated.
 * Query: ?status=confirmed&limit=20&cursor=<starts_at ISO>
 */
router.get('/me/appointments', async (req, res, next) => {
    try {
        const limit = Math.min(parseInt(req.query.limit ?? '20', 10), 50)
        const status = req.query.status ?? 'confirmed'
        const cursor = req.query.cursor ?? null

        let q = `
      SELECT b.id, b.user_uid, b.status, b.reminder_sent_at, b.created_at,
             s.starts_at, s.ends_at
        FROM bookings b
        JOIN doctor_slots s ON s.id = b.slot_id
       WHERE b.doctor_uid = $1
         AND b.status = $2`
        const p = [req.uid, status]
        let idx = 3

        if (cursor) { q += ` AND s.starts_at > $${idx++}`; p.push(cursor) }
        p.push(limit)
        q += ` ORDER BY s.starts_at ASC LIMIT $${idx}`

        const { rows } = await pool.query(q, p)
        const nextCursor = rows.length === limit ? rows[rows.length - 1].starts_at : null
        res.json({ appointments: rows, nextCursor })
    } catch (e) { next(e) }
})

// ─── POST /bookings/:id/notes ────────────────────────────────────────────────────
/**
 * Doctor-only: add or update private consult notes for a booking.
 * Notes are not visible to the user (stripped in GET /bookings/:id).
 */
router.post('/:id/notes', async (req, res, next) => {
    try {
        const { notes } = req.body
        if (!notes || typeof notes !== 'string')
            return res.status(400).json({ error: 'notes (string) required' })

        const { rows: [booking] } = await pool.query(
            `UPDATE bookings SET notes = $1
        WHERE id = $2 AND doctor_uid = $3
        RETURNING id, doctor_uid, notes, updated_at`,
            [notes.slice(0, 10_000), req.params.id, req.uid]
        )
        if (!booking) return res.status(404).json({ error: 'Booking not found or you are not the doctor' })
        res.json({ booking })
    } catch (e) { next(e) }
})

// ─── GET /bookings/:id/notes ─────────────────────────────────────────────────────
/**
 * Doctor-only: read private consult notes.
 */
router.get('/:id/notes', async (req, res, next) => {
    try {
        const { rows: [booking] } = await pool.query(
            `SELECT id, notes, updated_at FROM bookings WHERE id = $1 AND doctor_uid = $2`,
            [req.params.id, req.uid]
        )
        if (!booking) return res.status(404).json({ error: 'Booking not found or you are not the doctor' })
        res.json({ notes: booking.notes, updatedAt: booking.updated_at })
    } catch (e) { next(e) }
})

// ─── POST /bookings/:id/care-plan ────────────────────────────────────────────────
/**
 * Doctor-only: create/update post-consult care plan.
 * Body: { nextSteps: string[], followUpDate?: 'YYYY-MM-DD', notes?: string }
 */
router.post('/:id/care-plan', async (req, res, next) => {
    try {
        const { nextSteps = [], followUpDate = null, notes = null } = req.body

        if (!Array.isArray(nextSteps) || nextSteps.length === 0)
            return res.status(400).json({ error: 'nextSteps must be a non-empty array of strings' })

        // Verify caller is the doctor for this booking
        const { rows: [booking] } = await pool.query(
            `SELECT id FROM bookings WHERE id = $1 AND doctor_uid = $2`,
            [req.params.id, req.uid]
        )
        if (!booking) return res.status(404).json({ error: 'Booking not found or you are not the doctor' })

        const { rows: [carePlan] } = await pool.query(
            `INSERT INTO care_plans (booking_id, doctor_uid, next_steps, follow_up_date, notes)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (booking_id) DO UPDATE
         SET next_steps     = EXCLUDED.next_steps,
             follow_up_date = EXCLUDED.follow_up_date,
             notes          = EXCLUDED.notes,
             updated_at     = NOW()
       RETURNING id, booking_id, next_steps, follow_up_date, notes, updated_at`,
            [
                req.params.id, req.uid,
                nextSteps.map((s) => String(s).slice(0, 500)),
                followUpDate,
                notes?.slice(0, 5000) ?? null,
            ]
        )
        res.status(201).json({ carePlan })
    } catch (e) { next(e) }
})

// ─── GET /bookings/:id/care-plan ─────────────────────────────────────────────────
/**
 * User or doctor can read the care plan.
 */
router.get('/:id/care-plan', async (req, res, next) => {
    try {
        const { rows: [carePlan] } = await pool.query(
            `SELECT cp.id, cp.next_steps, cp.follow_up_date, cp.notes, cp.updated_at
         FROM care_plans cp
         JOIN bookings b ON b.id = cp.booking_id
        WHERE cp.booking_id = $1
          AND (b.user_uid = $2 OR b.doctor_uid = $2)`,
            [req.params.id, req.uid]
        )
        if (!carePlan) return res.status(404).json({ error: 'Care plan not found or you are not a participant' })
        // Strip private doctor notes from user view
        const isDoctor = (
            await pool.query(`SELECT 1 FROM bookings WHERE id = $1 AND doctor_uid = $2`, [req.params.id, req.uid])
        ).rows.length > 0
        if (!isDoctor) delete carePlan.notes

        res.json({ carePlan })
    } catch (e) { next(e) }
})

export default router
