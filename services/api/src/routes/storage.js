import express from 'express'
import { requireAuth } from '../middleware/requireAuth.js'
import { getStorage } from 'firebase-admin/storage'

const router = express.Router()
router.use(requireAuth)

const SIGNED_URL_OPTS = { version: 'v4', action: 'read', expires: Date.now() + 60 * 60 * 1000 }

/**
 * POST /storage/upload-url
 * Generate a signed URL for the client to upload a file directly to Firebase Storage.
 * Body: { filename, contentType }
 * Access is scoped to users/{uid}/uploads/*
 */
router.post('/upload-url', async (req, res, next) => {
    try {
        const { filename, contentType = 'application/octet-stream' } = req.body
        if (!filename || typeof filename !== 'string') {
            return res.status(400).json({ error: 'filename is required' })
        }
        // Sanitise: no path traversal
        const safe = filename.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 200)
        const path = `users/${req.uid}/uploads/${Date.now()}_${safe}`

        const bucket = getStorage().bucket()
        const file = bucket.file(path)

        const [url] = await file.getSignedUrl({
            version: 'v4',
            action: 'write',
            expires: Date.now() + 15 * 60 * 1000,  // 15 min upload window
            contentType,
        })

        res.json({ uploadUrl: url, objectPath: path })
    } catch (e) { next(e) }
})

/**
 * GET /storage/download-url/:objectId
 * Generate a signed download URL for an object owned by the requesting user.
 * :objectId is a base64url-encoded object path.
 */
router.get('/download-url/:objectId', async (req, res, next) => {
    try {
        let objectPath
        try {
            objectPath = Buffer.from(req.params.objectId, 'base64url').toString('utf-8')
        } catch {
            return res.status(400).json({ error: 'Invalid objectId' })
        }

        // Enforce ownership: path must start with users/{uid}/
        const expectedPrefix = `users/${req.uid}/`
        if (!objectPath.startsWith(expectedPrefix)) {
            return res.status(403).json({ error: 'Access denied' })
        }

        const bucket = getStorage().bucket()
        const file = bucket.file(objectPath)
        const [exists] = await file.exists()
        if (!exists) return res.status(404).json({ error: 'Object not found' })

        const [url] = await file.getSignedUrl(SIGNED_URL_OPTS)
        res.json({ downloadUrl: url, expiresAt: new Date(SIGNED_URL_OPTS.expires).toISOString() })
    } catch (e) { next(e) }
})

export default router
