import 'dotenv/config'
import express from 'express'
import helmet from 'helmet'
import cors from 'cors'
import rateLimit from 'express-rate-limit'
import { initializeApp, cert } from 'firebase-admin/app'
import { healthRouter } from './routes/health.js'
import sessionsRouter from './routes/sessions.js'
import usersRouter from './routes/users.js'
import insightsRouter from './routes/insights.js'
import flagsRouter from './routes/flags.js'
import storageRouter from './routes/storage.js'
import safetyRouter from './routes/safety.js'
import memoryRouter from './routes/memory.js'
import wisdomRouter from './routes/wisdom.js'
import doctorsRouter from './routes/doctors.js'
import availabilityRouter from './routes/availability.js'
import bookingsRouter from './routes/bookings.js'
import subscriptionsRouter from './routes/subscriptions.js'
import paymentsRouter from './routes/payments.js'
import teleconsultRouter from './routes/teleconsult.js'
import dashboardRouter from './routes/dashboard.js'
import adminRouter from './routes/admin.js'
import legalRouter from './routes/legal.js'
import reportsRouter from './routes/reports.js'
import modelEvalRouter from './routes/modelEval.js'
import { errorHandler } from './middleware/errorHandler.js'
import { metricsMiddleware, metricsHandler } from './lib/metrics.js'
import { chatLimiter, bookingLimiter, paymentLimiter } from './lib/rateLimits.js'
import { logger } from './lib/logger.js'
import { runRetentionSweep, runDeletionSweep } from './jobs/retention.js'

// ─── Firebase Admin init ──────────────────────────────────────────────────────
const serviceAccount = process.env.FIREBASE_SERVICE_ACCOUNT_JSON
    ? JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON)
    : undefined

if (serviceAccount) {
    initializeApp({ credential: cert(serviceAccount) })
} else if (process.env.NODE_ENV !== 'test') {
    console.warn('[warn] FIREBASE_SERVICE_ACCOUNT_JSON not set — auth will fail')
}

// ─── App ─────────────────────────────────────────────────────────────────────
const app = express()

app.set('trust proxy', 1)   // needed for req.ip behind Cloud Run / LB

app.use(helmet())
app.use(cors({ origin: process.env.ALLOWED_ORIGINS?.split(',') || '*' }))
app.use(express.json({ limit: '50kb' }))

// Global rate limit: 100 req / minute per IP
app.use(rateLimit({
    windowMs: 60_000,
    max: 100,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many requests, please slow down.' },
}))

// ── Part 6: Observability middleware (GS-060) ────────────────────────────────
app.use(metricsMiddleware)

// ─── Routes ───────────────────────────────────────────────────────────────────
app.use('/health', healthRouter)
app.use('/flags', flagsRouter)      // public – no auth
app.use('/users', usersRouter)
app.use('/sessions', sessionsRouter)
app.use('/insights', insightsRouter)
app.use('/storage', storageRouter)
app.use('/safety', safetyRouter)
app.use('/memory', memoryRouter)
app.use('/wisdom', wisdomRouter)             // public – no auth required

// ── Part 5: Doctor Marketplace ─────────────────────────────────────────────────
app.use('/doctors', doctorsRouter)
app.use('/doctors', availabilityRouter)
app.use('/bookings', bookingsRouter)
app.use('/subscriptions', subscriptionsRouter)
app.use('/payments', paymentsRouter)         // order creation + webhook + receipt + refunds
app.use('/consult', teleconsultRouter)
app.use('/doctors', dashboardRouter)
app.use('/bookings', dashboardRouter)

// ── Part 6: Admin + Observability ──────────────────────────────────────────────
app.use('/admin', adminRouter)               // GS-059: flag management, safety events, user summary, set-role
app.use('/admin', modelEvalRouter)           // GS-062: model evaluation dashboard
app.get('/metrics', metricsHandler)           // GS-060: Prometheus scrape endpoint

// ── Part 7: Legal pages + Support ─────────────────────────────────────────────
app.use('/legal', legalRouter)               // GS-068: privacy, terms, disclaimer (public)
app.use('/reports', reportsRouter)           // GS-061: user reports + moderation queue

// ── Part 6: Retention job trigger (GS-057) ─────────────────────────────────────
// Call via Cloud Scheduler: POST /jobs/retention
import { requireAuth } from './middleware/requireAuth.js'
import { requireRole } from './middleware/requireRole.js'
app.post('/jobs/retention', requireAuth, requireRole('admin'), async (_req, res) => {
    const r1 = await runRetentionSweep()
    const r2 = await runDeletionSweep()
    res.json({ ...r1, ...r2 })
})

// 404 handler
app.use((_req, res) => res.status(404).json({ error: 'Not found' }))

// Global error handler
app.use(errorHandler)

const PORT = process.env.PORT || 3000
app.listen(PORT, () => logger.info(`API running on :${PORT}`))

export default app
