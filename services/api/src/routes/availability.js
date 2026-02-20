import express from 'express'
import { requireAuth } from '../middleware/requireAuth.js'
import { pool } from '../db/pool.js'

const router = express.Router()

// ─── GET /doctors/me/availability ──────────────────────────────────────────────
/**
 * Fetch own weekly availability templates.
 */
router.get('/me/availability', requireAuth, async (req, res, next) => {
    try {
        const { rows } = await pool.query(
            `SELECT id, day_of_week, start_time, end_time, slot_duration_mins,
              timezone, valid_from, valid_until, is_active
         FROM doctor_availability
        WHERE doctor_uid = $1
        ORDER BY day_of_week ASC, start_time ASC`,
            [req.uid]
        )
        res.json({ availability: rows })
    } catch (e) { next(e) }
})

// ─── POST /doctors/me/availability ─────────────────────────────────────────────
/**
 * Create a new weekly availability template.
 * Body: { dayOfWeek, startTime, endTime, slotDurationMins?, timezone?, validFrom?, validUntil? }
 */
router.post('/me/availability', requireAuth, async (req, res, next) => {
    try {
        const {
            dayOfWeek, startTime, endTime,
            slotDurationMins = 60,
            timezone = 'Asia/Kolkata',
            validFrom = new Date().toISOString().slice(0, 10),
            validUntil = null,
        } = req.body

        if (dayOfWeek === undefined || dayOfWeek < 0 || dayOfWeek > 6)
            return res.status(400).json({ error: 'dayOfWeek must be 0 (Sun) – 6 (Sat)' })

        if (!startTime || !endTime)
            return res.status(400).json({ error: 'startTime and endTime are required (HH:MM format)' })

        if (![30, 45, 60, 90, 120].includes(Number(slotDurationMins)))
            return res.status(400).json({ error: 'slotDurationMins must be 30, 45, 60, 90, or 120' })

        // Ensure doctor profile exists
        const { rows: [doc] } = await pool.query(
            `SELECT uid FROM doctor_profiles WHERE uid = $1`, [req.uid]
        )
        if (!doc) return res.status(403).json({ error: 'Doctor profile required — call POST /doctors/me first' })

        const { rows: [avail] } = await pool.query(
            `INSERT INTO doctor_availability
         (doctor_uid, day_of_week, start_time, end_time, slot_duration_mins, timezone, valid_from, valid_until)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
       RETURNING *`,
            [req.uid, dayOfWeek, startTime, endTime, slotDurationMins, timezone, validFrom, validUntil]
        )
        res.status(201).json({ availability: avail })
    } catch (e) {
        if (e.code === '23505') return res.status(409).json({ error: 'Availability template already exists for this day/time/valid_from' })
        next(e)
    }
})

// ─── DELETE /doctors/me/availability/:id ────────────────────────────────────────
router.delete('/me/availability/:id', requireAuth, async (req, res, next) => {
    try {
        const { rowCount } = await pool.query(
            `DELETE FROM doctor_availability WHERE id = $1 AND doctor_uid = $2`,
            [req.params.id, req.uid]
        )
        if (!rowCount) return res.status(404).json({ error: 'Availability template not found' })
        res.status(204).end()
    } catch (e) { next(e) }
})

// ─── POST /doctors/me/slots/generate ───────────────────────────────────────────
/**
 * Materialise slots from availability templates for a given date range.
 * Body: { from: 'YYYY-MM-DD', to: 'YYYY-MM-DD' }
 * Max window: 60 days.
 */
router.post('/me/slots/generate', requireAuth, async (req, res, next) => {
    try {
        const { from, to } = req.body
        if (!from || !to) return res.status(400).json({ error: '"from" and "to" dates required (YYYY-MM-DD)' })

        const fromDate = new Date(from)
        const toDate = new Date(to)
        if (isNaN(fromDate) || isNaN(toDate) || toDate <= fromDate)
            return res.status(400).json({ error: '"to" must be after "from"' })

        const maxDays = 60
        const days = (toDate - fromDate) / (1000 * 60 * 60 * 24)
        if (days > maxDays) return res.status(400).json({ error: `Date range cannot exceed ${maxDays} days` })

        // Fetch active templates for this doctor
        const { rows: templates } = await pool.query(
            `SELECT * FROM doctor_availability
        WHERE doctor_uid = $1
          AND is_active = TRUE
          AND (valid_until IS NULL OR valid_until >= $2)
          AND valid_from <= $3`,
            [req.uid, from, to]
        )

        if (!templates.length) return res.json({ slotsCreated: 0, message: 'No active templates found for this range' })

        // Iterate dates
        const inserted = []
        const cur = new Date(fromDate)
        while (cur <= toDate) {
            const dow = cur.getDay() // 0=Sun
            const matchingTemplates = templates.filter((t) => t.day_of_week === dow)

            for (const tmpl of matchingTemplates) {
                // Build slots within the template's time window
                const [sh, sm] = tmpl.start_time.split(':').map(Number)
                const [eh, em] = tmpl.end_time.split(':').map(Number)
                const startMins = sh * 60 + sm
                const endMins = eh * 60 + em
                const durMins = tmpl.slot_duration_mins

                for (let m = startMins; m + durMins <= endMins; m += durMins) {
                    const slotStart = new Date(cur)
                    slotStart.setHours(Math.floor(m / 60), m % 60, 0, 0)
                    const slotEnd = new Date(slotStart)
                    slotEnd.setMinutes(slotEnd.getMinutes() + durMins)

                    try {
                        const { rows: [slot] } = await pool.query(
                            `INSERT INTO doctor_slots (doctor_uid, starts_at, ends_at)
               VALUES ($1, $2, $3)
               ON CONFLICT (doctor_uid, starts_at) DO NOTHING
               RETURNING id`,
                            [req.uid, slotStart.toISOString(), slotEnd.toISOString()]
                        )
                        if (slot) inserted.push(slot.id)
                    } catch (_) { /* skip conflicts silently */ }
                }
            }
            cur.setDate(cur.getDate() + 1)
        }

        res.status(201).json({ slotsCreated: inserted.length, slotIds: inserted })
    } catch (e) { next(e) }
})

// ─── GET /slots ─────────────────────────────────────────────────────────────────
/**
 * Public: list open slots for a doctor in a date range.
 * Query: ?doctorUid=&from=YYYY-MM-DD&to=YYYY-MM-DD&limit=50
 */
router.get('/slots', async (req, res, next) => {
    try {
        const { doctorUid, from, to } = req.query
        if (!doctorUid || !from || !to)
            return res.status(400).json({ error: 'doctorUid, from, and to are required' })

        const limit = Math.min(parseInt(req.query.limit ?? '50', 10), 100)

        const { rows } = await pool.query(
            `SELECT id, doctor_uid, starts_at, ends_at, capacity, booked_count
         FROM doctor_slots
        WHERE doctor_uid = $1
          AND status = 'open'
          AND starts_at >= $2::timestamptz
          AND ends_at   <= ($3::date + INTERVAL '1 day')::timestamptz
          AND booked_count < capacity
        ORDER BY starts_at ASC
        LIMIT $4`,
            [doctorUid, from, to, limit]
        )
        res.json({ slots: rows })
    } catch (e) { next(e) }
})

export default router
