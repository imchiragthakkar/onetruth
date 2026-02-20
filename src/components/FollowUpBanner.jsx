import React, { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { getFollowUpContent, getDaysSinceCrisis } from '../../services/ai/safety/followUp.js'

const OPT_OUT_KEY = 'follow_up_opted_out'

/**
 * FollowUpBanner – GS-039
 *
 * Displayed on the Home screen after a crisis event.
 * Shown based on `crisis_date` in localStorage.
 * Dismissible per session; opt-out dismisses permanently (localStorage flag).
 * All content is non-medical.
 */
export default function FollowUpBanner() {
    const navigate = useNavigate()
    const [content, setContent] = useState(null)
    const [dismissed, setDismissed] = useState(false)

    useEffect(() => {
        const optedOut = localStorage.getItem(OPT_OUT_KEY) === 'true'
        if (optedOut) return

        const days = getDaysSinceCrisis()
        if (days === null) return                    // No crisis event recorded

        const followUp = getFollowUpContent(days)
        if (!followUp) return                        // No content for this day

        setContent(followUp)
    }, [])

    if (!content || dismissed) return null

    function handleDismiss() { setDismissed(true) }

    function handleOptOut() {
        localStorage.setItem(OPT_OUT_KEY, 'true')
        setDismissed(true)
    }

    return (
        <div
            className="follow-up-banner"
            role="complementary"
            aria-label="Follow-up check-in"
            data-testid="follow-up-banner"
        >
            <div className="follow-up-inner">
                {/* Main message */}
                <p className="follow-up-message">{content.message}</p>

                {/* Grounding exercise */}
                <details className="follow-up-exercise">
                    <summary className="follow-up-exercise-label">💆 Grounding exercise</summary>
                    <p className="follow-up-exercise-body">{content.groundingExercise}</p>
                </details>

                {/* Professional CTA */}
                <p className="follow-up-cta">{content.professionalCTA}</p>

                {/* Emergency resources (Day 1 only) */}
                {content.showResources && (
                    <button
                        className="follow-up-help-btn"
                        onClick={() => navigate('/help')}
                        data-testid="follow-up-help-link"
                    >
                        View emergency resources →
                    </button>
                )}

                {/* Actions */}
                <div className="follow-up-actions">
                    <button
                        className="follow-up-dismiss-btn"
                        onClick={handleDismiss}
                        data-testid="follow-up-dismiss"
                    >
                        Dismiss
                    </button>
                    <button
                        className="follow-up-optout-btn"
                        onClick={handleOptOut}
                        data-testid="follow-up-opt-out"
                    >
                        Don't show again
                    </button>
                </div>
            </div>
        </div>
    )
}
