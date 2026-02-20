import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuthStore } from '../store/useAuthStore'

export default function Auth() {
    const navigate = useNavigate()
    const { signIn, signUp, signInWithGoogle, sendMagicLink, otpCooldown, otpEmail } = useAuthStore()

    const [mode, setMode] = useState('magic')   // 'magic' | 'password' | 'signup'
    const [email, setEmail] = useState('')
    const [password, setPassword] = useState('')
    const [linkSent, setLinkSent] = useState(false)
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState(null)

    const handleMagicLink = async (e) => {
        e.preventDefault()
        setError(null); setLoading(true)
        try {
            await sendMagicLink(email)
            setLinkSent(true)
        } catch (err) {
            setError(err.message || 'Failed to send link.')
        } finally { setLoading(false) }
    }

    const handlePassword = async (e) => {
        e.preventDefault()
        setError(null); setLoading(true)
        try {
            if (mode === 'signup') { await signUp(email, password) }
            else { await signIn(email, password) }
            navigate('/home')
        } catch (err) {
            setError(err.message || 'Authentication failed.')
        } finally { setLoading(false) }
    }

    const handleGoogle = async () => {
        setError(null); setLoading(true)
        try {
            await signInWithGoogle()
            navigate('/home')
        } catch (err) {
            setError(err.message || 'Google sign-in failed.')
        } finally { setLoading(false) }
    }

    return (
        <div
            className="gs-page"
            style={{ background: 'linear-gradient(160deg, var(--color-primary-50) 0%, var(--color-bg) 50%)' }}
        >
            <div className="gs-container" style={{ paddingTop: 'var(--space-12)' }}>
                {/* Brand */}
                <div style={{ textAlign: 'center', marginBottom: 'var(--space-8)' }}>
                    <div style={{ fontSize: 52, marginBottom: 'var(--space-2)' }} aria-hidden="true">🌅</div>
                    <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 'var(--text-h2)', fontWeight: 700 }}>
                        Guru Sahayak
                    </h1>
                    <p style={{ color: 'var(--color-text-muted)', marginTop: 'var(--space-1)' }}>
                        Your wise guide, always here.
                    </p>
                </div>

                <div className="gs-card gs-stack gs-stack-4">
                    {/* Mode tabs */}
                    <div style={{ display: 'flex', borderRadius: 'var(--radius-md)', overflow: 'hidden', border: '1px solid var(--color-border)', background: 'var(--color-surface-2)' }} role="tablist" aria-label="Sign in method">
                        {[['magic', '✉️ Magic Link'], ['password', '🔑 Password'], ['signup', '✨ Sign Up']].map(([m, label]) => (
                            <button
                                key={m}
                                role="tab"
                                aria-selected={mode === m}
                                onClick={() => { setMode(m); setError(null); setLinkSent(false) }}
                                style={{
                                    flex: 1, padding: 'var(--space-2)', fontSize: 11, fontWeight: 600, border: 'none', cursor: 'pointer',
                                    background: mode === m ? 'var(--color-primary-600)' : 'transparent',
                                    color: mode === m ? '#fff' : 'var(--color-text-muted)',
                                    transition: 'background var(--dur-fast) ease, color var(--dur-fast) ease',
                                }}
                            >
                                {label}
                            </button>
                        ))}
                    </div>

                    {/* Magic Link */}
                    {mode === 'magic' && !linkSent && (
                        <form onSubmit={handleMagicLink} className="gs-stack gs-stack-4" aria-label="Magic link sign-in">
                            <div>
                                <label className="gs-label" htmlFor="ml-email">Email address</label>
                                <input id="ml-email" className="gs-input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" required autoComplete="email" />
                            </div>
                            {error && <p role="alert" style={{ color: 'var(--color-error)', fontSize: 'var(--text-sm)' }}>{error}</p>}
                            <button type="submit" className="gs-btn gs-btn-primary gs-btn-full" disabled={loading || otpCooldown > 0}>
                                {loading ? 'Sending…' : otpCooldown > 0 ? `Resend in ${otpCooldown}s` : 'Send Magic Link →'}
                            </button>
                        </form>
                    )}

                    {mode === 'magic' && linkSent && (
                        <div style={{ textAlign: 'center', padding: 'var(--space-6) 0' }} role="status" aria-live="polite">
                            <div style={{ fontSize: 48 }}>📬</div>
                            <h2 style={{ fontFamily: 'var(--font-display)', fontWeight: 700, margin: 'var(--space-3) 0 var(--space-2)' }}>Check your email</h2>
                            <p style={{ color: 'var(--color-text-muted)', fontSize: 'var(--text-sm)' }}>
                                We sent a sign-in link to <strong>{email}</strong>. Tap the link to sign in.
                            </p>
                            {otpCooldown > 0 && (
                                <p style={{ marginTop: 'var(--space-4)', fontSize: 12, color: 'var(--color-text-muted)' }}>
                                    Resend available in {otpCooldown}s
                                </p>
                            )}
                        </div>
                    )}

                    {/* Password sign-in / sign-up */}
                    {(mode === 'password' || mode === 'signup') && (
                        <form onSubmit={handlePassword} className="gs-stack gs-stack-4" aria-label={mode === 'signup' ? 'Create account' : 'Password sign-in'}>
                            <div>
                                <label className="gs-label" htmlFor="pw-email">Email address</label>
                                <input id="pw-email" className="gs-input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" required autoComplete="email" />
                            </div>
                            <div>
                                <label className="gs-label" htmlFor="pw-password">Password</label>
                                <input id="pw-password" className="gs-input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" required autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} minLength={8} />
                            </div>
                            {error && <p role="alert" style={{ color: 'var(--color-error)', fontSize: 'var(--text-sm)' }}>{error}</p>}
                            <button type="submit" className="gs-btn gs-btn-primary gs-btn-full" disabled={loading}>
                                {loading ? 'Please wait…' : mode === 'signup' ? 'Create Account →' : 'Sign In →'}
                            </button>
                        </form>
                    )}

                    <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)' }}>
                        <div style={{ flex: 1, height: 1, background: 'var(--color-border)' }} />
                        <span style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>or</span>
                        <div style={{ flex: 1, height: 1, background: 'var(--color-border)' }} />
                    </div>

                    <button
                        className="gs-btn gs-btn-ghost gs-btn-full"
                        onClick={handleGoogle}
                        disabled={loading}
                        aria-label="Continue with Google"
                    >
                        <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" alt="" width={18} height={18} aria-hidden="true" />
                        Continue with Google
                    </button>
                </div>

                <p style={{ textAlign: 'center', color: 'var(--color-text-muted)', fontSize: 12, marginTop: 'var(--space-5)' }}>
                    By signing in you agree to our <a href="/privacy">Privacy Policy</a>.
                </p>
            </div>
        </div>
    )
}
