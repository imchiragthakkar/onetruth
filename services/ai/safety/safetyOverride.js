/**
 * safetyOverride.js — GS-047
 *
 * Client-side safety check for the booking confirmation step.
 * Called before the user submits a booking — if HIGH risk is detected in any
 * contemporaneous free-text input (e.g. "reason for booking"), the booking is
 * interrupted and the user is redirected to /crisis.
 *
 * Usage in a booking form:
 *   import { checkBookingRisk } from '../../services/ai/safety/safetyOverride'
 *   const safe = await checkBookingRisk(reasonText, navigate, '/booking')
 *   if (!safe) return   // booking cancelled — user on crisis screen
 */
import { classifyRisk, RiskLevel } from './riskClassifier.js'

/**
 * Run a risk check on free-text booking input.
 * If HIGH risk is detected, navigates to /crisis and returns false.
 * If MEDIUM risk, returns a soft-warning payload but still allows booking.
 *
 * @param {string}   text       - Free-text input to classify (reason, notes, etc.)
 * @param {Function} navigate   - react-router navigate function
 * @param {string}   returnTo   - Path to return to after crisis acknowledgement
 * @returns {{ safe: boolean, level: string, softWarning: string|null }}
 */
export function checkBookingRisk(text, navigate, returnTo = '/booking') {
    if (!text || typeof text !== 'string' || text.trim().length < 3) {
        return { safe: true, level: RiskLevel.LOW, softWarning: null }
    }

    const risk = classifyRisk(text)

    if (risk.level === RiskLevel.HIGH) {
        if (typeof navigate === 'function') {
            navigate('/crisis', {
                state: {
                    returnTo,
                    riskLevel: risk.level,
                    signals: risk.signals,
                    source: 'booking',
                },
            })
        }
        return { safe: false, level: risk.level, softWarning: null }
    }

    if (risk.level === RiskLevel.MEDIUM) {
        return {
            safe: true,
            level: risk.level,
            softWarning: "Before you continue — it sounds like things might be hard right now. You can always reach out to a helpline (iCall: 9152987821) if you need immediate support.",
        }
    }

    return { safe: true, level: RiskLevel.LOW, softWarning: null }
}
