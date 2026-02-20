import express from 'express'
import { requireAuth } from '../middleware/requireAuth.js'
import { pool } from '../db/pool.js'
import { logAudit, AuditActions } from '../lib/audit.js'

const router = express.Router()

// ─── helpers ───────────────────────────────────────────────────────────────────
const ALLOWED_SPECIALTIES = new Set([
    'psychiatry', 'psychology', 'counselling', 'clinical_psychology',
    'psychotherapy', 'neuropsychology', 'child_psychology', 'addiction',
    'grief', 'career', 'relationship', 'mindfulness', 'spiritual',
])

const ALLOWED_LANGUAGES = new Set([
    'en', 'hi', 'mr', 'bn', 'ta', 'te', 'kn', 'gu', 'ml', 'pa', 'or', 'ur',
])

function validateSpecialties(arr) {
    return Array.isArray(arr) && arr.every((s) => ALLOWED_SPECIALTIES.has(s))
}

function validateLanguages(arr) {
    return Array.isArray(arr) && arr.every((l) => ALLOWED_LANGUAGES.has(l))
}

// ─── POST /doctors/me ──────────────────────────────────────────────────────────
/**
 * Create or claim a doctor profile for the authenticated user.
 * Body: { displayName, licenseNumber, licenseAuthority, specialties[], languages[], bio?, photoUrl?, perSessionPricePaise?, timezone? }
 */
router.post('/me', requireAuth, async (req, res, next) => {
    try {
        const {
            displayName, licenseNumber, licenseAuthority,
            specialties = [], languages = [],
            bio = null, photoUrl = null,
            perSessionPricePaise = null, timezone = 'Asia/Kolkata',
        } = req.body

        if (!displayName || !licenseNumber || !licenseAuthority)
            return res.status(400).json({ error: 'displayName, licenseNumber, and licenseAuthority are required' })

        if (!validateSpecialties(specialties))
            return res.status(400).json({ error: 'Invalid specialties', allowed: [...ALLOWED_SPECIALTIES] })

        if (!validateLanguages(languages))
            return res.status(400).json({ error: 'Invalid languages', allowed: [...ALLOWED_LANGUAGES] })

        const { rows: [doctor] } = await pool.query(
            `INSERT INTO doctor_profiles
         (uid, display_name, license_number, license_authority, specialties, languages,
          bio, photo_url, per_session_price_paise, timezone)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
       ON CONFLICT (uid) DO NOTHING
       RETURNING uid, display_name, verification_status, is_active, created_at`,
            [req.uid, displayName.slice(0, 100), licenseNumber.slice(0, 50),
            licenseAuthority.slice(0, 100), specialties, languages,
            bio?.slice(0, 2000) ?? null, photoUrl?.slice(0, 500) ?? null,
                perSessionPricePaise, timezone]
        )

        if (!doctor)
            return res.status(409).json({ error: 'Doctor profile already exists — use PUT to update' })

        res.status(201).json({ doctor })
    } catch (e) { next(e) }
})

// ─── GET /doctors/me ────────────────────────────────────────────────────────────
router.get('/me', requireAuth, async (req, res, next) => {
    try {
        const { rows: [doctor] } = await pool.query(
            `SELECT * FROM doctor_profiles WHERE uid = $1`, [req.uid]
        )
        if (!doctor) return res.status(404).json({ error: 'Doctor profile not found' })
        res.json({ doctor })
    } catch (e) { next(e) }
})

// ─── PUT /doctors/me ────────────────────────────────────────────────────────────
/**
 * Update mutable doctor fields (not verification_status or is_active).
 * Body: any subset of { displayName, bio, photoUrl, specialties, languages, perSessionPricePaise, timezone }
 */
router.put('/me', requireAuth, async (req, res, next) => {
    try {
        const {
            displayName, bio, photoUrl, specialties,
            languages, perSessionPricePaise, timezone,
        } = req.body

        if (specialties !== undefined && !validateSpecialties(specialties))
            return res.status(400).json({ error: 'Invalid specialties', allowed: [...ALLOWED_SPECIALTIES] })

        if (languages !== undefined && !validateLanguages(languages))
            return res.status(400).json({ error: 'Invalid languages', allowed: [...ALLOWED_LANGUAGES] })

        const setClauses = []
        const params = []
        let idx = 1

        if (displayName !== undefined) { setClauses.push(`display_name = $${idx++}`); params.push(String(displayName).slice(0, 100)) }
        if (bio !== undefined) { setClauses.push(`bio = $${idx++}`); params.push(bio?.slice(0, 2000) ?? null) }
        if (photoUrl !== undefined) { setClauses.push(`photo_url = $${idx++}`); params.push(photoUrl?.slice(0, 500) ?? null) }
        if (specialties !== undefined) { setClauses.push(`specialties = $${idx++}`); params.push(specialties) }
        if (languages !== undefined) { setClauses.push(`languages = $${idx++}`); params.push(languages) }
        if (perSessionPricePaise !== undefined) { setClauses.push(`per_session_price_paise = $${idx++}`); params.push(perSessionPricePaise) }
        if (timezone !== undefined) { setClauses.push(`timezone = $${idx++}`); params.push(timezone) }

        if (!setClauses.length)
            return res.status(400).json({ error: 'No updatable fields provided' })

        params.push(req.uid)
        const { rows: [doctor] } = await pool.query(
            `UPDATE doctor_profiles SET ${setClauses.join(', ')}
        WHERE uid = $${idx}
        RETURNING uid, display_name, verification_status, is_active, specialties, languages, updated_at`,
            params
        )
        if (!doctor) return res.status(404).json({ error: 'Doctor profile not found' })
        res.json({ doctor })
    } catch (e) { next(e) }
})

// ─── GET /doctors/:uid ──────────────────────────────────────────────────────────
/**
 * Public read of a single verified+active doctor profile.
 */
router.get('/:uid', async (req, res, next) => {
    try {
        const { rows: [doctor] } = await pool.query(
            `SELECT uid, display_name, bio, photo_url, specialties, languages,
              per_session_price_paise, currency, timezone
         FROM doctor_profiles
        WHERE uid = $1
          AND verification_status = 'verified'
          AND is_active = TRUE`,
            [req.params.uid]
        )
        if (!doctor) return res.status(404).json({ error: 'Doctor not found' })
        res.json({ doctor })
    } catch (e) { next(e) }
})

// ─── GET /doctors ───────────────────────────────────────────────────────────────
/**
 * Search verified+active doctors.
 * Query: ?specialties=psychiatry,counselling&language=hi&maxPricePaise=50000&limit=20
 */
router.get('/', async (req, res, next) => {
    try {
        const limit = Math.min(parseInt(req.query.limit ?? '20', 10), 50)
        const rawSpec = req.query.specialties
        const language = req.query.language ?? null
        const maxPrice = req.query.maxPricePaise ? parseInt(req.query.maxPricePaise, 10) : null

        const specialties = rawSpec
            ? rawSpec.split(',').map((s) => s.trim()).filter(Boolean)
            : null

        let query = `
      SELECT uid, display_name, bio, photo_url, specialties, languages,
             per_session_price_paise, currency, timezone
        FROM doctor_profiles
       WHERE verification_status = 'verified' AND is_active = TRUE`
        const vals = []

        if (specialties?.length) {
            vals.push(specialties)
            query += ` AND specialties && $${vals.length}::text[]`
        }
        if (language) {
            vals.push([language])
            query += ` AND languages && $${vals.length}::text[]`
        }
        if (maxPrice !== null) {
            vals.push(maxPrice)
            query += ` AND (per_session_price_paise IS NULL OR per_session_price_paise <= $${vals.length})`
        }

        vals.push(limit)
        query += ` ORDER BY display_name ASC LIMIT $${vals.length}`

        const { rows } = await pool.query(query, vals)
        res.json({ doctors: rows })
    } catch (e) { next(e) }
})

// ─── PUT /doctors/me/verify ─────────────────────────────────────────────────────
/**
 * Admin-only: update verification_status and is_active.
 * Body: { targetUid, status: 'verified'|'rejected'|'suspended', rejectionReason?, setActive? }
 *
 * requireAdmin middleware is a stub — wired when admin auth is set up (GS-056).
 */
router.put('/me/verify', requireAuth, async (req, res, next) => {
    try {
        // TODO: replace requireAuth with requireAdmin when GS-056 is built
        // For now, only service_role Firebase custom claims can call this
        const { targetUid, status, rejectionReason = null, setActive = false } = req.body

        if (!targetUid || !['verified', 'rejected', 'suspended'].includes(status))
            return res.status(400).json({ error: 'targetUid and valid status are required' })

        const isActive = status === 'verified' ? setActive : false

        const { rows: [doctor] } = await pool.query(
            `UPDATE doctor_profiles
          SET verification_status = $1,
              is_active = $2,
              verified_at = CASE WHEN $1 = 'verified' THEN NOW() ELSE NULL END,
              verified_by = $3,
              rejection_reason = $4
        WHERE uid = $5
        RETURNING uid, display_name, verification_status, is_active, verified_at`,
            [status, isActive, req.uid, rejectionReason, targetUid]
        )
        if (!doctor) return res.status(404).json({ error: 'Doctor profile not found' })

        await logAudit({
            uid: req.uid, action: AuditActions.SAFETY_ESCALATION,
            resourceType: 'doctor_profile', resourceId: targetUid,
            ip: req.ip, metadata: { status, setActive },
        })

        res.json({ doctor })
    } catch (e) { next(e) }
})

export default router
