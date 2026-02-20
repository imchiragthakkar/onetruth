import admin from 'firebase-admin'

// Initialise Firebase Admin SDK (once)
if (!admin.apps.length) {
    admin.initializeApp({
        credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON)),
        projectId: process.env.VITE_FIREBASE_PROJECT_ID,
    })
}

/**
 * Middleware: verify Firebase ID token from Authorization: Bearer <token>
 * Sets req.uid, req.email, req.role, req.claims on success.
 * Role is read from Firebase custom claims; defaults to 'user'.
 */
export async function requireAuth(req, res, next) {
    const header = req.headers.authorization
    if (!header?.startsWith('Bearer ')) {
        return res.status(401).json({ error: 'Missing Authorization header' })
    }
    const token = header.slice(7)
    try {
        const decoded = await admin.auth().verifyIdToken(token)
        req.uid = decoded.uid
        req.email = decoded.email
        req.claims = decoded
        req.role = decoded.role ?? 'user'   // set via POST /admin/set-role
        next()
    } catch {
        return res.status(401).json({ error: 'Invalid or expired token' })
    }
}

