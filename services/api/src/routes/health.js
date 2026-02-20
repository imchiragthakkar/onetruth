import express from 'express'
const router = express.Router()

/**
 * GET /health
 * Health check endpoint — used by load balancers and CI.
 */
router.get('/', (req, res) => {
    res.json({
        status: 'ok',
        service: 'guru-sahayak-api',
        version: process.env.npm_package_version || '1.0.0',
        timestamp: new Date().toISOString(),
        environment: process.env.NODE_ENV || 'development',
    })
})

export default router
