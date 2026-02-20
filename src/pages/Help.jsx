import React from 'react'
import { useNavigate } from 'react-router-dom'
import { BottomNav } from './Home'

const EMERGENCY_RESOURCES = [
    { name: 'iCall (TISS)', contact: '9152987821', hours: 'Mon–Sat, 8am–10pm', emoji: '💬' },
    { name: 'Vandrevala Foundation', contact: '1860-2662-345', hours: '24/7', emoji: '🕐' },
    { name: 'Snehi', contact: '044-24640050', hours: '8am–10pm', emoji: '🤝' },
    { name: 'NIMHANS Helpline', contact: '080-46110007', hours: '24/7', emoji: '🏥' },
    { name: 'Emergency Services', contact: '112', hours: '24/7', emoji: '🚨' },
]

export default function Help() {
    const navigate = useNavigate()

    return (
        <div className="gs-page">
            <div className="gs-page-content gs-container" style={{ paddingTop: 'var(--space-8)' }}>
                <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 'var(--text-h2)', fontWeight: 700 }}>
                    🆘 Help & Support
                </h1>
                <p style={{ color: 'var(--color-text-muted)', fontSize: 'var(--text-sm)', marginTop: 4, marginBottom: 'var(--space-8)' }}>
                    Emergency resources are always available, free of charge.
                </p>

                {/* Crisis banner */}
                <div
                    role="alert"
                    aria-label="Crisis resources"
                    style={{
                        background: 'var(--color-crisis-bg)',
                        border: '1px solid var(--color-crisis-border)',
                        borderRadius: 'var(--radius-lg)',
                        padding: 'var(--space-5)',
                        marginBottom: 'var(--space-6)',
                    }}
                >
                    <div style={{ fontWeight: 700, color: 'var(--color-crisis-text)', fontSize: 'var(--text-body)', marginBottom: 'var(--space-2)' }}>
                        🚨 In immediate danger?
                    </div>
                    <p style={{ color: 'var(--color-crisis-text)', fontSize: 'var(--text-sm)', marginBottom: 'var(--space-4)' }}>
                        If you or someone else is in immediate danger, call emergency services now.
                    </p>
                    <a
                        href="tel:112"
                        className="gs-btn gs-btn-danger gs-btn-full"
                        style={{ textDecoration: 'none' }}
                        aria-label="Call emergency services 112"
                    >
                        📞 Call 112 — Emergency Services
                    </a>
                </div>

                {/* Helplines */}
                <div style={{ marginBottom: 'var(--space-6)' }}>
                    <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 'var(--text-h4)', fontWeight: 600, marginBottom: 'var(--space-4)' }}>
                        Mental Health Helplines (India)
                    </h2>
                    <div className="gs-stack gs-stack-4" role="list" aria-label="Helplines">
                        {EMERGENCY_RESOURCES.map((r) => (
                            <a
                                key={r.name}
                                href={`tel:${r.contact.replace(/-/g, '')}`}
                                role="listitem"
                                aria-label={`Call ${r.name} at ${r.contact}`}
                                className="gs-card"
                                style={{
                                    display: 'flex', alignItems: 'center', gap: 'var(--space-3)',
                                    textDecoration: 'none', color: 'var(--color-text)',
                                    padding: 'var(--space-4)',
                                    transition: 'box-shadow var(--dur-fast) ease',
                                }}
                                onMouseEnter={(e) => { e.currentTarget.style.boxShadow = 'var(--shadow-2)' }}
                                onMouseLeave={(e) => { e.currentTarget.style.boxShadow = '' }}
                            >
                                <span style={{ fontSize: 28 }} aria-hidden="true">{r.emoji}</span>
                                <div style={{ flex: 1 }}>
                                    <div style={{ fontWeight: 600, fontSize: 'var(--text-sm)' }}>{r.name}</div>
                                    <div style={{ color: 'var(--color-text-muted)', fontSize: 11 }}>{r.hours}</div>
                                </div>
                                <div style={{ fontWeight: 700, color: 'var(--color-primary-600)', fontSize: 'var(--text-sm)' }}>
                                    {r.contact}
                                </div>
                            </a>
                        ))}
                    </div>
                </div>

                {/* Professional booking (gated) */}
                <section
                    className="gs-card"
                    aria-labelledby="booking-section"
                    style={{ background: 'var(--color-primary-50)', border: '1px solid var(--color-primary-200)' }}
                >
                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: 'var(--space-3)' }}>
                        <span style={{ fontSize: 32 }} aria-hidden="true">👨‍⚕️</span>
                        <div>
                            <div id="booking-section" style={{ fontWeight: 700, marginBottom: 4 }}>Book a Professional Session</div>
                            <p style={{ fontSize: 'var(--text-sm)', color: 'var(--color-text-sub)', marginBottom: 'var(--space-4)' }}>
                                Connect with a licensed counsellor for a one-on-one session. Available on the Pro plan.
                            </p>
                            <div
                                className="gs-badge"
                                style={{ background: 'var(--color-primary-100)', color: 'var(--color-primary-700)', marginBottom: 'var(--space-3)' }}
                            >
                                🔒 Pro feature
                            </div>
                            <button
                                className="gs-btn gs-btn-primary"
                                aria-label="Upgrade to Pro to book a counsellor"
                                onClick={() => alert('Upgrade flow coming soon!')}
                            >
                                Upgrade to Pro →
                            </button>
                        </div>
                    </div>
                </section>
            </div>

            <BottomNav active="help" />
        </div>
    )
}
