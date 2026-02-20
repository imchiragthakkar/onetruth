import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuthStore } from '../store/useAuthStore'

const AGE_BANDS = [
    { id: 'teen', label: 'Teen', range: '14 – 17', emoji: '🎒', isMinor: true },
    { id: 'young_adult', label: 'Young Adult', range: '18 – 25', emoji: '🚀', isMinor: false },
    { id: 'adult', label: 'Adult', range: '26 – 45', emoji: '💼', isMinor: false },
    { id: 'elder', label: 'Elder', range: '46 – 60', emoji: '🌿', isMinor: false },
]

const CONSENT_VERSION = '1.0'

const steps = ['age', 'consent', 'disclaimer', 'done']

export default function Onboarding() {
    const navigate = useNavigate()
    const { completeOnboarding } = useAuthStore()

    const [step, setStep] = useState(0)
    const [selectedBand, setBand] = useState(null)
    const [consentChecked, setCon] = useState(false)
    const [saving, setSaving] = useState(false)
    const [error, setError] = useState(null)

    const currentStep = steps[step]
    const band = AGE_BANDS.find((b) => b.id === selectedBand)

    const goNext = () => setStep((s) => Math.min(s + 1, steps.length - 1))

    const handleFinish = async () => {
        if (!band) return
        setSaving(true)
        setError(null)
        try {
            await completeOnboarding({
                ageBand: band.id,
                isMinor: band.isMinor,
                consentVersion: CONSENT_VERSION,
            })
            navigate('/home')
        } catch (e) {
            setError('Something went wrong. Please try again.')
        } finally {
            setSaving(false)
        }
    }

    return (
        <div className="gs-page" style={{ background: 'var(--color-primary-50)' }}>
            {/* Progress bar */}
            <div aria-hidden="true" style={{ height: 4, background: 'var(--color-primary-200)' }}>
                <div
                    style={{
                        height: '100%',
                        width: `${((step + 1) / steps.length) * 100}%`,
                        background: 'var(--color-primary-500)',
                        transition: 'width var(--dur-slow) var(--ease-out)',
                    }}
                />
            </div>

            <div className="gs-container" style={{ paddingTop: 'var(--space-10)', paddingBottom: 'var(--space-10)' }}>
                {/* ── Step: Age Band ─────────────────────────────────────────────── */}
                {currentStep === 'age' && (
                    <div className="gs-stack gs-stack-6">
                        <div>
                            <div className="gs-badge gs-badge-orange" style={{ marginBottom: 'var(--space-3)' }}>Step 1 of 4</div>
                            <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 'var(--text-h2)', fontWeight: 700, color: 'var(--color-neutral-900)' }}>
                                How old are you?
                            </h1>
                            <p style={{ color: 'var(--color-text-sub)', marginTop: 'var(--space-2)' }}>
                                This helps us give you relevant, age-appropriate guidance.
                            </p>
                        </div>

                        <div className="gs-stack gs-stack-4" role="radiogroup" aria-label="Select your age band">
                            {AGE_BANDS.map((b) => (
                                <button
                                    key={b.id}
                                    role="radio"
                                    aria-checked={selectedBand === b.id}
                                    onClick={() => setBand(b.id)}
                                    className="gs-card"
                                    style={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: 'var(--space-4)',
                                        cursor: 'pointer',
                                        border: `2px solid ${selectedBand === b.id ? 'var(--color-primary-500)' : 'var(--color-border)'}`,
                                        background: selectedBand === b.id ? 'var(--color-primary-50)' : 'var(--color-surface)',
                                        transition: 'border-color var(--dur-fast) ease, background var(--dur-fast) ease',
                                        textAlign: 'left',
                                    }}
                                >
                                    <span style={{ fontSize: 32 }} aria-hidden="true">{b.emoji}</span>
                                    <div>
                                        <div style={{ fontWeight: 700, fontSize: 'var(--text-body)' }}>{b.label}</div>
                                        <div style={{ color: 'var(--color-text-muted)', fontSize: 'var(--text-sm)' }}>Ages {b.range}</div>
                                    </div>
                                    {selectedBand === b.id && (
                                        <div style={{ marginLeft: 'auto', color: 'var(--color-primary-600)', fontWeight: 700 }}>✓</div>
                                    )}
                                </button>
                            ))}
                        </div>

                        {band?.isMinor && (
                            <div
                                role="alert"
                                style={{
                                    background: 'var(--color-primary-100)',
                                    border: '1px solid var(--color-primary-200)',
                                    borderRadius: 'var(--radius-md)',
                                    padding: 'var(--space-4)',
                                    fontSize: 'var(--text-sm)',
                                    color: 'var(--color-primary-700)',
                                }}
                            >
                                👋 Welcome! Because you're under 18, some features are designed with extra safety care. Your well-being is our priority.
                            </div>
                        )}

                        <button
                            className="gs-btn gs-btn-primary gs-btn-full"
                            onClick={goNext}
                            disabled={!selectedBand}
                            aria-label="Continue to consent"
                        >
                            Continue →
                        </button>
                    </div>
                )}

                {/* ── Step: Consent ─────────────────────────────────────────────── */}
                {currentStep === 'consent' && (
                    <div className="gs-stack gs-stack-6">
                        <div>
                            <div className="gs-badge gs-badge-orange" style={{ marginBottom: 'var(--space-3)' }}>Step 2 of 4</div>
                            <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 'var(--text-h2)', fontWeight: 700 }}>
                                Before we begin
                            </h1>
                            <p style={{ color: 'var(--color-text-sub)', marginTop: 'var(--space-2)' }}>
                                Please review and agree to how Guru Sahayak works.
                            </p>
                        </div>

                        <div className="gs-card gs-stack gs-stack-4" style={{ fontSize: 'var(--text-sm)', color: 'var(--color-text-sub)' }}>
                            {[
                                ['🤖', 'AI, not a human', 'Guru Sahayak is an AI assistant. It is not a licensed therapist, doctor, or legal adviser.'],
                                ['🔒', 'Your data is private', 'Your conversations are stored securely and never shared with third parties or used for advertising.'],
                                ['🆘', 'Crisis support is always free', 'Emergency resources and crisis help are never paywalled, no matter your plan.'],
                                ['🗑️', 'You can leave anytime', 'You can delete all your data or revoke consent at any time from Settings.'],
                            ].map(([icon, title, body]) => (
                                <div key={title} style={{ display: 'flex', gap: 'var(--space-3)' }}>
                                    <span style={{ fontSize: 20 }} aria-hidden="true">{icon}</span>
                                    <div>
                                        <div style={{ fontWeight: 600, color: 'var(--color-text)' }}>{title}</div>
                                        <div>{body}</div>
                                    </div>
                                </div>
                            ))}
                        </div>

                        <label style={{ display: 'flex', gap: 'var(--space-3)', alignItems: 'flex-start', cursor: 'pointer' }}>
                            <input
                                type="checkbox"
                                checked={consentChecked}
                                onChange={(e) => setCon(e.target.checked)}
                                aria-label="I agree to the terms above"
                                style={{ marginTop: 3, width: 18, height: 18, accentColor: 'var(--color-primary-600)', flexShrink: 0 }}
                            />
                            <span style={{ fontSize: 'var(--text-sm)', color: 'var(--color-text-sub)' }}>
                                I understand and agree to the above. I consent to my conversation data being stored to provide me with personalised guidance (Consent v{CONSENT_VERSION}).
                            </span>
                        </label>

                        <div style={{ display: 'flex', gap: 'var(--space-3)' }}>
                            <button
                                className="gs-btn gs-btn-ghost"
                                onClick={() => setStep((s) => s - 1)}
                                aria-label="Go back"
                            >
                                ← Back
                            </button>
                            <button
                                className="gs-btn gs-btn-primary"
                                style={{ flex: 1 }}
                                onClick={goNext}
                                disabled={!consentChecked}
                                aria-label="Continue to disclaimers"
                            >
                                I Agree →
                            </button>
                        </div>
                    </div>
                )}

                {/* ── Step: Disclaimer ──────────────────────────────────────────── */}
                {currentStep === 'disclaimer' && (
                    <div className="gs-stack gs-stack-6">
                        <div>
                            <div className="gs-badge gs-badge-orange" style={{ marginBottom: 'var(--space-3)' }}>Step 3 of 4</div>
                            <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 'var(--text-h2)', fontWeight: 700 }}>
                                A few important notes
                            </h1>
                        </div>

                        <div className="gs-stack gs-stack-4">
                            {[
                                { icon: '💛', text: 'Guru Sahayak is a supportive tool, not a replacement for professional mental health care. If you are in distress, please reach out to a professional.' },
                                { icon: '🚨', text: 'If you are in immediate danger, please call 112 (India Emergency) or iCall at 9152987821 right now.' },
                                { icon: '🔁', text: 'The AI may occasionally be wrong. Always use your own judgement when making important life decisions.' },
                            ].map(({ icon, text }) => (
                                <div
                                    key={text.slice(0, 20)}
                                    className="gs-card"
                                    style={{ display: 'flex', gap: 'var(--space-3)', padding: 'var(--space-4)' }}
                                >
                                    <span style={{ fontSize: 24, flexShrink: 0 }} aria-hidden="true">{icon}</span>
                                    <p style={{ fontSize: 'var(--text-sm)', color: 'var(--color-text-sub)' }}>{text}</p>
                                </div>
                            ))}
                        </div>

                        <div style={{ display: 'flex', gap: 'var(--space-3)' }}>
                            <button className="gs-btn gs-btn-ghost" onClick={() => setStep((s) => s - 1)} aria-label="Go back">← Back</button>
                            <button
                                className="gs-btn gs-btn-primary"
                                style={{ flex: 1 }}
                                onClick={goNext}
                                aria-label="I understand, continue"
                            >
                                I Understand →
                            </button>
                        </div>
                    </div>
                )}

                {/* ── Step: Done ────────────────────────────────────────────────── */}
                {currentStep === 'done' && (
                    <div className="gs-stack gs-stack-6" style={{ textAlign: 'center', paddingTop: 'var(--space-8)' }}>
                        <div
                            style={{
                                width: 80, height: 80, borderRadius: 'var(--radius-full)',
                                background: 'var(--color-primary-100)',
                                display: 'flex', alignItems: 'center', justifyContent: 'center',
                                margin: '0 auto',
                                fontSize: 40,
                            }}
                            aria-hidden="true"
                        >
                            🌅
                        </div>
                        <div>
                            <div className="gs-badge gs-badge-orange" style={{ margin: '0 auto var(--space-3)' }}>Step 4 of 4</div>
                            <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 'var(--text-h2)', fontWeight: 700 }}>
                                You're all set, {band?.label}!
                            </h1>
                            <p style={{ color: 'var(--color-text-sub)', marginTop: 'var(--space-2)' }}>
                                Guru Sahayak is ready to be your guide. Start with whatever is on your mind.
                            </p>
                        </div>

                        {error && (
                            <div role="alert" style={{ color: 'var(--color-error)', fontSize: 'var(--text-sm)', textAlign: 'center' }}>{error}</div>
                        )}

                        <button
                            className="gs-btn gs-btn-primary gs-btn-full"
                            onClick={handleFinish}
                            disabled={saving}
                            aria-label="Enter Guru Sahayak"
                        >
                            {saving ? 'Setting up…' : 'Enter Guru Sahayak 🌅'}
                        </button>
                    </div>
                )}
            </div>
        </div>
    )
}
