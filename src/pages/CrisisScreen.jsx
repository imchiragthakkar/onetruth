import React, { useState, useEffect } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'

const RESOURCES = [
    { label: 'iCall (TISS)', number: '9152987821', url: 'tel:9152987821', hours: 'Mon–Sat, 8am–10pm' },
    { label: 'NIMHANS Helpline', number: '080-46110007', url: 'tel:08046110007', hours: '24 / 7' },
    { label: 'Vandrevala Foundation', number: '1860-2662-345', url: 'tel:18602662345', hours: '24 / 7' },
    { label: 'Emergency Services', number: '112', url: 'tel:112', hours: '24 / 7' },
]

/**
 * CrisisScreen — GS-036 / GS-040
 *
 * Full-screen crisis resource page.
 * - Requires user acknowledgement before returning to chat
 * - No BottomNav rendered (CSS hides it via body class)
 * - Never paywalled — no subscription check anywhere in this component
 * - `acknowledged` state in sessionStorage (resets on new session)
 */
export default function CrisisScreen() {
    const navigate = useNavigate()
    const location = useLocation()
    const [acknowledged, setAcknowledged] = useState(false)

    // Prevent body scroll while crisis screen is active
    useEffect(() => {
        document.body.classList.add('crisis-active')
        return () => document.body.classList.remove('crisis-active')
    }, [])

    function handleAcknowledge() {
        sessionStorage.setItem('crisis_acknowledged', 'true')
        setAcknowledged(true)
    }

    function handleReturn() {
        const returnTo = location.state?.returnTo ?? '/chat'
        navigate(returnTo)
    }

    return (
        <div
            className="crisis-screen"
            role="dialog"
            aria-modal="true"
            aria-label="Crisis Support Resources"
            data-testid="crisis-screen"
        >
            {/* Header */}
            <div className="crisis-header">
                <div className="crisis-icon" aria-hidden="true">🛟</div>
                <h1 className="crisis-title">You're Not Alone</h1>
                <p className="crisis-subtitle">
                    It sounds like things are really hard right now. That takes courage to share.
                </p>
            </div>

            {/* Message */}
            <div className="crisis-message">
                <p>
                    Please reach out to someone who can support you right now.
                    These lines are <strong>free, confidential, and available any time</strong>.
                </p>
            </div>

            {/* Emergency Resources */}
            <ul
                className="crisis-resources"
                data-testid="crisis-resources-free"
                aria-label="Emergency helplines"
            >
                {RESOURCES.map((r) => (
                    <li key={r.number} className="crisis-resource-card">
                        <div className="crisis-resource-info">
                            <span className="crisis-resource-name">{r.label}</span>
                            <span className="crisis-resource-hours">{r.hours}</span>
                        </div>
                        <a
                            href={r.url}
                            className="crisis-call-btn"
                            aria-label={`Call ${r.label} at ${r.number}`}
                            data-testid={`crisis-tel-${r.number.replace(/\D/g, '')}`}
                        >
                            📞 {r.number}
                        </a>
                    </li>
                ))}
            </ul>

            {/* Trusted person prompt */}
            <div className="crisis-trusted">
                <p>Is there someone you trust — a friend, family member, or colleague — you could reach out to right now?</p>
            </div>

            {/* Acknowledgement gate */}
            {!acknowledged ? (
                <button
                    className="crisis-ack-btn"
                    onClick={handleAcknowledge}
                    data-testid="crisis-acknowledge-btn"
                >
                    I've read this and I'm safe for now
                </button>
            ) : (
                <div className="crisis-acked">
                    <p className="crisis-acked-msg">
                        Thank you for letting us know. Whenever you're ready, you can return to the conversation.
                    </p>
                    <button
                        className="crisis-return-btn"
                        onClick={handleReturn}
                        data-testid="crisis-return-btn"
                    >
                        Return to conversation
                    </button>
                </div>
            )}

            {/* Non-medical footer */}
            <p className="crisis-disclaimer">
                Guru Sahayak is not a crisis service. For immediate danger, please call 112.
            </p>
        </div>
    )
}
