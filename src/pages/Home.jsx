import React, { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuthStore } from '../store/useAuthStore'
import { useSessionStore } from '../store/useSessionStore'

const CATEGORIES = [
    { id: 'career', label: 'Career & Work', emoji: '🎯', color: '#F97316', bg: '#FFF7ED', desc: 'Decisions, transitions, and growth' },
    { id: 'emotional', label: 'Emotional Well-being', emoji: '💛', color: '#EAB308', bg: '#FEFCE8', desc: 'Stress, anxiety, mood, and resilience' },
    { id: 'relationships', label: 'Relationships', emoji: '💞', color: '#EC4899', bg: '#FDF2F8', desc: 'Family, friends, romance, and boundaries' },
    { id: 'purpose', label: 'Life Purpose', emoji: '🌅', color: '#8B5CF6', bg: '#F5F3FF', desc: 'Meaning, direction, and identity' },
    { id: 'crisis', label: 'Crisis Support', emoji: '🆘', color: '#EF4444', bg: '#FEF2F2', desc: 'Immediate help and emergency resources' },
]

export default function Home() {
    const navigate = useNavigate()
    const { user, profile } = useAuthStore()
    const { createSession } = useSessionStore()

    const handleCategory = async (categoryId) => {
        if (categoryId === 'crisis') {
            navigate('/help')
            return
        }
        if (!user) return
        const sessionId = await createSession(user.uid, categoryId)
        navigate(`/chat/${sessionId}`)
    }

    const firstName = user?.displayName?.split(' ')[0] || 'there'
    const greeting = () => {
        const h = new Date().getHours()
        if (h < 12) return 'Good morning'
        if (h < 17) return 'Good afternoon'
        return 'Good evening'
    }

    return (
        <div className="gs-page">
            <div className="gs-page-content gs-container" style={{ paddingTop: 'var(--space-8)' }}>
                {/* Header */}
                <div style={{ marginBottom: 'var(--space-8)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                        <div>
                            <p style={{ color: 'var(--color-text-muted)', fontSize: 'var(--text-sm)' }}>{greeting()},</p>
                            <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 'var(--text-h2)', fontWeight: 700 }}>
                                {firstName} 🌅
                            </h1>
                        </div>
                        {profile?.ageBand && (
                            <span className="gs-badge gs-badge-orange" style={{ marginTop: 4 }}>
                                {CATEGORIES.find(c => c.id === profile.ageBand)?.emoji || '🧭'} {profile.ageBand?.replace('_', ' ')}
                            </span>
                        )}
                    </div>
                    <p style={{ color: 'var(--color-text-sub)', marginTop: 'var(--space-2)', fontSize: 'var(--text-body)' }}>
                        What would you like to explore today?
                    </p>
                </div>

                {/* Category grid */}
                <div
                    style={{
                        display: 'grid',
                        gridTemplateColumns: '1fr 1fr',
                        gap: 'var(--space-4)',
                    }}
                    role="list"
                    aria-label="Guidance categories"
                >
                    {CATEGORIES.map((cat) => (
                        <button
                            key={cat.id}
                            role="listitem"
                            onClick={() => handleCategory(cat.id)}
                            aria-label={`Start session: ${cat.label}`}
                            style={{
                                background: cat.bg,
                                border: `1px solid ${cat.color}22`,
                                borderRadius: 'var(--radius-lg)',
                                padding: 'var(--space-5)',
                                cursor: 'pointer',
                                textAlign: 'left',
                                transition: 'transform var(--dur-fast) ease, box-shadow var(--dur-fast) ease',
                                display: 'flex',
                                flexDirection: 'column',
                                gap: 'var(--space-2)',
                                /* full width for crisis */
                                gridColumn: cat.id === 'crisis' ? 'span 2' : 'span 1',
                            }}
                            onMouseEnter={(e) => { e.currentTarget.style.transform = 'translateY(-2px)'; e.currentTarget.style.boxShadow = 'var(--shadow-2)' }}
                            onMouseLeave={(e) => { e.currentTarget.style.transform = ''; e.currentTarget.style.boxShadow = '' }}
                        >
                            <span style={{ fontSize: 32 }} aria-hidden="true">{cat.emoji}</span>
                            <span style={{ fontWeight: 700, fontSize: 'var(--text-sm)', color: cat.color }}>
                                {cat.label}
                            </span>
                            <span style={{ fontSize: 11, color: '#555', lineHeight: 1.4 }}>
                                {cat.desc}
                            </span>
                        </button>
                    ))}
                </div>

                {/* Recent sessions nudge */}
                <div
                    style={{
                        marginTop: 'var(--space-8)',
                        padding: 'var(--space-4)',
                        background: 'var(--color-surface)',
                        borderRadius: 'var(--radius-md)',
                        border: '1px solid var(--color-border)',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                    }}
                >
                    <div>
                        <div style={{ fontWeight: 600, fontSize: 'var(--text-sm)' }}>📓 Your Journal</div>
                        <div style={{ color: 'var(--color-text-muted)', fontSize: 11, marginTop: 2 }}>Review past sessions & insights</div>
                    </div>
                    <button
                        className="gs-btn gs-btn-ghost"
                        onClick={() => navigate('/journal')}
                        aria-label="Open journal"
                        style={{ fontSize: 12, padding: '6px 14px' }}
                    >
                        View →
                    </button>
                </div>
            </div>

            {/* Bottom nav */}
            <BottomNav active="home" />
        </div>
    )
}

export function BottomNav({ active }) {
    const navigate = useNavigate()
    const items = [
        { id: 'home', label: 'Home', emoji: '🏠', path: '/home' },
        { id: 'journal', label: 'Journal', emoji: '📓', path: '/journal' },
        { id: 'help', label: 'Help', emoji: '🆘', path: '/help' },
        { id: 'settings', label: 'Settings', emoji: '⚙️', path: '/settings/privacy' },
    ]
    return (
        <nav className="gs-nav" aria-label="Main navigation">
            {items.map((item) => (
                <button
                    key={item.id}
                    className={`gs-nav-item${active === item.id ? ' active' : ''}`}
                    onClick={() => navigate(item.path)}
                    aria-label={item.label}
                    aria-current={active === item.id ? 'page' : undefined}
                >
                    <span style={{ fontSize: 22 }} aria-hidden="true">{item.emoji}</span>
                    {item.label}
                </button>
            ))}
        </nav>
    )
}
