import express from 'express'
import crypto from 'node:crypto'
import { requireAuth } from '../middleware/requireAuth.js'
import { pool } from '../db/pool.js'
import { logger } from '../lib/logger.js'
import { logAudit } from '../lib/audit.js'
import { paymentFailuresTotal } from '../lib/metrics.js'

const router = express.Router()

// ─── helpers ───────────────────────────────────────────────────────────────────

/** Generate human-readable invoice number: INV-YYYYMMDD-XXXX */
async function generateInvoiceNumber() {
    const { rows: [{ nextval }] } = await pool.query(`SELECT nextval('invoice_seq')`)
    const date = new Date().toISOString().slice(0, 10).replace(/-/g, '')
    return `INV-${date}-${String(nextval).padStart(4, '0')}`
}

/** Verify Razorpay webhook HMAC-SHA256 signature */
function verifyRazorpaySignature(body, signature) {
    const secret = process.env.RAZORPAY_WEBHOOK_SECRET
    if (!secret) throw new Error('RAZORPAY_WEBHOOK_SECRET not configured')
    const expected = crypto
        .createHmac('sha256', secret)
        .update(body) // raw body string
        .digest('hex')
    return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature))
}

// ─── POST /payments/orders ──────────────────────────────────────────────────────
/**
 * Create a Razorpay payment order.
 * Body: { amountPaise, currency?, bookingId?, purpose: 'booking'|'subscription' }
 *
 * In production: calls Razorpay API to create order, stores provider_order_id.
 * Stub: generates a synthetic order_id for development.
 */
router.post('/orders', requireAuth, async (req, res, next) => {
    try {
        const {
            amountPaise, currency = 'INR',
            bookingId = null, purpose = 'booking',
        } = req.body

        if (!amountPaise || typeof amountPaise !== 'number' || amountPaise <= 0)
            return res.status(400).json({ error: 'amountPaise must be a positive integer' })

        if (!['booking', 'subscription'].includes(purpose))
            return res.status(400).json({ error: 'purpose must be "booking" or "subscription"' })

        // Verify booking exists and belongs to this user
        if (bookingId) {
            const { rows: [bk] } = await pool.query(
                `SELECT id FROM bookings WHERE id = $1 AND user_uid = $2`,
                [bookingId, req.uid]
            )
            if (!bk) return res.status(404).json({ error: 'Booking not found or not yours' })
        }

        // ── Razorpay API call (stubbed for development) ───────────────────────────
        // In production replace this block with:
        //   const Razorpay = (await import('razorpay')).default
        //   const rz = new Razorpay({ key_id: process.env.RAZORPAY_KEY_ID, key_secret: process.env.RAZORPAY_KEY_SECRET })
        //   const rzOrder = await rz.orders.create({ amount: amountPaise, currency, receipt: req.uid })
        const providerOrderId = `order_${crypto.randomBytes(10).toString('hex')}`
        // ─────────────────────────────────────────────────────────────────────────

        const invoiceNumber = await generateInvoiceNumber()

        const { rows: [order] } = await pool.query(
            `INSERT INTO payment_orders
         (uid, booking_id, provider, provider_order_id, amount_paise, currency, purpose, invoice_number)
       VALUES ($1, $2, 'razorpay', $3, $4, $5, $6, $7)
       RETURNING id, provider_order_id, amount_paise, currency, status, invoice_number, created_at`,
            [req.uid, bookingId, providerOrderId, amountPaise, currency, purpose, invoiceNumber]
        )

        res.status(201).json({
            order,
            // Pass back to client for Razorpay checkout widget
            providerOrderId: order.provider_order_id,
            keyId: process.env.RAZORPAY_KEY_ID ?? 'rzp_test_placeholder',
        })
    } catch (e) { next(e) }
})

// ─── POST /payments/webhook ─────────────────────────────────────────────────────
/**
 * Razorpay webhook endpoint.
 * MUST be mounted BEFORE JSON body-parser so that rawBody is available.
 * Validates HMAC-SHA256 signature, then updates order status.
 *
 * Expected events:
 *   payment.authorized → status: 'paid'
 *   payment.failed     → status: 'failed'
 *   refund.created     → status: 'refunded', stores refund_id
 */
router.post(
    '/webhook',
    express.raw({ type: 'application/json' }),  // raw body for HMAC
    async (req, res) => {
        const signature = req.headers['x-razorpay-signature']
        if (!signature) return res.status(400).json({ error: 'Missing signature' })

        const rawBody = req.body.toString('utf8')

        try {
            if (!verifyRazorpaySignature(rawBody, signature)) {
                return res.status(401).json({ error: 'Invalid webhook signature' })
            }
        } catch (err) {
            logger.error('[webhook] Signature verification error', { error: err.message })
            return res.status(500).json({ error: 'Webhook signature check failed' })
        }

        let payload
        try { payload = JSON.parse(rawBody) } catch {
            return res.status(400).json({ error: 'Invalid JSON payload' })
        }

        const event = payload.event
        const providerEventId = payload.account_id
            ? `${payload.account_id}_${event}_${Date.now()}`
            : `${event}_${payload.payload?.payment?.entity?.id ?? payload.payload?.refund?.entity?.id ?? crypto.randomUUID()}`

        // ── GS-052: Idempotency check ────────────────────────────────────────
        try {
            const { rows: [existing] } = await pool.query(
                `SELECT id, status FROM webhook_events WHERE provider_event_id = $1`,
                [providerEventId]
            )
            if (existing?.status === 'processed') {
                logger.info('[webhook] Duplicate event skipped', { providerEventId })
                return res.status(200).json({ received: true, duplicate: true })
            }

            // Insert new event (or update if 'received' but not yet processed)
            await pool.query(
                `INSERT INTO webhook_events (provider, event_type, provider_event_id, payload)
                 VALUES ('razorpay', $1, $2, $3)
                 ON CONFLICT (provider_event_id) DO NOTHING`,
                [event, providerEventId, payload]
            )
        } catch (err) {
            logger.error('[webhook] Idempotency check failed', { error: err.message })
            // Continue processing — idempotency is a guard, not a gate
        }
        // ─────────────────────────────────────────────────────────────────────

        const { payload: { payment, refund } = {} } = payload

        try {
            if (event === 'payment.authorized' || event === 'payment.captured') {
                const providerPaymentId = payment?.entity?.id
                const providerOrderId = payment?.entity?.order_id
                if (providerOrderId) {
                    await pool.query(
                        `UPDATE payment_orders
                SET status = 'paid', provider_payment_id = $1
              WHERE provider_order_id = $2`,
                        [providerPaymentId, providerOrderId]
                    )
                }
            }

            if (event === 'payment.failed') {
                const providerOrderId = payment?.entity?.order_id
                if (providerOrderId) {
                    await pool.query(
                        `UPDATE payment_orders SET status = 'failed' WHERE provider_order_id = $1`,
                        [providerOrderId]
                    )
                    paymentFailuresTotal.inc({ provider: 'razorpay', event_type: event })
                }
            }

            if (event === 'refund.created') {
                const refundId = refund?.entity?.id
                const providerPaymentId = refund?.entity?.payment_id
                if (providerPaymentId) {
                    await pool.query(
                        `UPDATE payment_orders
                SET status = 'refunded', refund_id = $1
              WHERE provider_payment_id = $2`,
                        [refundId, providerPaymentId]
                    )
                }
            }

            // Mark webhook event as processed
            await pool.query(
                `UPDATE webhook_events SET status = 'processed', processed_at = NOW()
                  WHERE provider_event_id = $1`,
                [providerEventId]
            ).catch(() => { }) // non-critical

            res.status(200).json({ received: true })
        } catch (err) {
            logger.error('[webhook] Database error', { error: err.message })
            // Mark as failed for retry
            await pool.query(
                `UPDATE webhook_events SET status = 'failed', error_message = $1
                  WHERE provider_event_id = $2`,
                [err.message, providerEventId]
            ).catch(() => { })
            // Return 200 to prevent Razorpay retrying — log for manual review
            res.status(200).json({ received: true, warning: 'DB update failed — check server logs' })
        }
    }
)

// ─── GET /payments/:orderId/receipt ─────────────────────────────────────────────
/**
 * Return structured invoice/receipt data for a paid order.
 */
router.get('/:orderId/receipt', requireAuth, async (req, res, next) => {
    try {
        const { rows: [order] } = await pool.query(
            `SELECT id, invoice_number, amount_paise, currency, status, purpose,
              provider_payment_id, booking_id, created_at
         FROM payment_orders
        WHERE id = $1 AND uid = $2`,
            [req.params.orderId, req.uid]
        )
        if (!order) return res.status(404).json({ error: 'Order not found' })
        if (order.status !== 'paid') return res.status(409).json({ error: `Receipt only available for paid orders (status: ${order.status})` })

        res.json({
            receipt: {
                invoiceNumber: order.invoice_number,
                amountPaise: order.amount_paise,
                amountFormatted: `₹${(order.amount_paise / 100).toFixed(2)}`,
                currency: order.currency,
                purpose: order.purpose,
                transactionId: order.provider_payment_id,
                bookingId: order.booking_id,
                issuedAt: order.created_at,
            },
        })
    } catch (e) { next(e) }
})

// ─── POST /payments/refunds — GS-051 ────────────────────────────────────────────
/**
 * Request a refund for a paid booking.
 * Body: { bookingId }
 *
 * Cancellation window:
 *   > 24h before slot  → 'full'    (100%)
 *   2–24h before slot  → 'partial' (50%)
 *   < 2h before slot   → 'none'    (0%)
 */
router.post('/refunds', requireAuth, async (req, res, next) => {
    try {
        const { bookingId } = req.body
        if (!bookingId) return res.status(400).json({ error: 'bookingId is required' })

        // Fetch booking + slot start time
        const { rows: [booking] } = await pool.query(
            `SELECT b.id, b.user_uid, b.status, s.starts_at
               FROM bookings b
               JOIN doctor_slots s ON s.id = b.slot_id
              WHERE b.id = $1 AND b.user_uid = $2`,
            [bookingId, req.uid]
        )
        if (!booking) return res.status(404).json({ error: 'Booking not found or not yours' })
        if (booking.status !== 'cancelled')
            return res.status(409).json({ error: 'Booking must be cancelled before requesting a refund' })

        // Fetch the paid payment order
        const { rows: [order] } = await pool.query(
            `SELECT id, amount_paise, status, provider_payment_id
               FROM payment_orders
              WHERE booking_id = $1 AND uid = $2 AND status = 'paid'`,
            [bookingId, req.uid]
        )
        if (!order) return res.status(409).json({ error: 'No paid payment found for this booking' })

        // Determine refund eligibility by time until slot
        const hoursUntilSlot = (new Date(booking.starts_at) - new Date()) / (1000 * 60 * 60)
        let refundEligibility, refundAmountPaise
        if (hoursUntilSlot > 24) {
            refundEligibility = 'full'
            refundAmountPaise = order.amount_paise
        } else if (hoursUntilSlot >= 2) {
            refundEligibility = 'partial'
            refundAmountPaise = Math.floor(order.amount_paise * 0.5)
        } else {
            refundEligibility = 'none'
            refundAmountPaise = 0
        }

        if (refundAmountPaise === 0) {
            return res.status(409).json({
                error: 'Cancellation window expired — no refund eligible',
                refundEligibility,
                hoursUntilSlot: Math.max(0, hoursUntilSlot).toFixed(1),
            })
        }

        // ── Razorpay refund API (stub) ─────────────────────────────────────
        const refundId = `rfnd_${crypto.randomBytes(10).toString('hex')}`
        // In production:
        //   const rz = new Razorpay({ ... })
        //   const rzRefund = await rz.payments.refund(order.provider_payment_id, { amount: refundAmountPaise })
        //   refundId = rzRefund.id
        // ────────────────────────────────────────────────────────────────────

        await pool.query(
            `UPDATE payment_orders
                SET status = 'refunded', refund_id = $1
              WHERE id = $2`,
            [refundId, order.id]
        )

        await logAudit({
            uid: req.uid, action: 'payment.refund_created',
            resourceType: 'payment_order', resourceId: order.id,
            ip: req.ip, metadata: { refundId, refundAmountPaise, refundEligibility },
        })

        res.json({
            refund: {
                refundId,
                refundEligibility,
                refundAmountPaise,
                refundFormatted: `₹${(refundAmountPaise / 100).toFixed(2)}`,
                originalAmountPaise: order.amount_paise,
            },
        })
    } catch (e) { next(e) }
})

export default router
