import React, { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuthStore } from '../store/useAuthStore'
import { useSessionStore } from '../store/useSessionStore'
import { BottomNav } from './Home'

const CATEGORY_EMOJI = {
    career: '🎯', emotional: '💛', relationships: '💞', purpose: '🌅',
}

const MOCK_SESSIONS = [
    { id: 'mock-1', category: 'career', createdAt: { seconds: Date.now() / 1000 - 86400 * 2 }, summary: 'Explored options for transitioning from corporate to entrepreneurship.', rootCause: 'Fear of financial instability', actions: ['Research 3 business ideas', 'Talk to 2 founders this month'] },
    { id: 'mock-2', category: 'emotional', createdAt: { seconds: Date.now() / 1000 - 86400 }, summary: 'Discussed anxiety around parental expectations during exam season.', rootCause: 'High external pressure + low self-compassion', actions: ['5-min morning breathing practice', 'Share one feeling with a trusted friend'] },
]

function timeAgo(ts) {
    const secs = Math.floor(Date.now() / 1000 - (ts?.seconds || 0))
    if (secs < 3600) return `${Math.floor(secs / 60)}m ago`
    if (secs < 86400) return `${Math.floor(secs / 3600)}h ago`
    return `${Math.floor(secs / 86400)}d ago`
}

export default function Journal() {
    const navigate = useNavigate()
    const { user } = useAuthStore()
    const { sessions, loadSessions, deleteSession, loading } = useSessionStore()
    const [expanded, setExpanded] = useState(null)
    const [confirmDelete, setConfirmDelete] = useState(null)

    useEffect(() => {
        if (user?.uid) loadSessions(user.uid)
    }, [user])

    const displaySessions = sessions.length > 0 ? sessions : MOCK_SESSIONS

    const handleDelete = async (id) => {
        await deleteSession(id)
        setConfirmDelete(null)
        setExpanded(null)
    }

    return (
        <div className="gs-page">
            <div className="gs-page-content gs-container" style={{ paddingTop: 'var(--space-8)' }}>
                {/* Header */}
                <div style={{ marginBottom: 'var(--space-6)' }}>
                    <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 'var(--text-h2)', fontWeight: 700 }}>
                        📓 Your Journal
                    </h1>
                    <p style={{ color: 'var(--color-text-muted)', fontSize: 'var(--text-sm)', marginTop: 4 }}>
                        Past sessions and insights
                    </p>
                </div>

                {/* Empty state */}
                {displaySessions.length === 0 && !loading && (
                    <div style={{ textAlign: 'center', padding: 'var(--space-16) 0', color: 'var(--color-text-muted)' }}>
                        <div style={{ fontSize: 48, marginBottom: 'var(--space-4)' }}>📭</div>
                        <p>No sessions yet. Start a conversation from Home.</p>
                        <button className="gs-btn gs-btn-primary" onClick={() => navigate('/home')} style={{ marginTop: 'var(--space-4)' }}>
                            Start a session →
                        </button>
                    </div>
                )}

                {/* Session list */}
                <div className="gs-stack gs-stack-4" role="list" aria-label="Past sessions">
                    {displaySessions.map((session) => (
                        <article
                            key={session.id}
                            role="listitem"
                            className="gs-card"
                            style={{ padding: 'var(--space-4)', cursor: 'pointer' }}
                            onClick={() => setExpanded(expanded === session.id ? null : session.id)}
                        >
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                                <div style={{ display: 'flex', gap: 'var(--space-3)', alignItems: 'center' }}>
                                    <span style={{ fontSize: 28 }} aria-hidden="true">{CATEGORY_EMOJI[session.category] || '💬'}</span>
                                    <div>
                                        <div style={{ fontWeight: 600, fontSize: 'var(--text-sm)' }}>
                                            {session.category?.replace('_', ' ').replace(/\b\w/g, l => l.toUpperCase())}
                                        </div>
                                        <div style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>
                                            {timeAgo(session.createdAt)}
                                        </div>
                                    </div>
                                </div>
                                <span aria-hidden="true" style={{ color: 'var(--color-text-muted)', fontSize: 18, transition: 'transform var(--dur-fast) ease', transform: expanded === session.id ? 'rotate(180deg)' : 'none' }}>
                                    ▾
                                </span>
                            </div>

                            {/* Summary preview */}
                            {session.summary && (
                                <p style={{ marginTop: 'var(--space-2)', fontSize: 'var(--text-sm)', color: 'var(--color-text-sub)', lineHeight: 1.5 }}>
                                    {session.summary}
                                </p>
                            )}

                            {/* Expanded insight view */}
                            {expanded === session.id && (
                                <div
                                    style={{ marginTop: 'var(--space-4)', borderTop: '1px solid var(--color-border)', paddingTop: 'var(--space-4)' }}
                                    onClick={(e) => e.stopPropagation()}
                                >
                                    {session.rootCause && (
                                        <div style={{ marginBottom: 'var(--space-3)' }}>
                                            <div style={{ fontWeight: 600, fontSize: 'var(--text-sm)', color: 'var(--color-primary-700)', marginBottom: 4 }}>
                                                🔍 Root cause identified
                                            </div>
                                            <div style={{ fontSize: 'var(--text-sm)', color: 'var(--color-text-sub)' }}>{session.rootCause}</div>
                                        </div>
                                    )}
                                    {session.actions?.length > 0 && (
                                        <div style={{ marginBottom: 'var(--space-4)' }}>
                                            <div style={{ fontWeight: 600, fontSize: 'var(--text-sm)', color: 'var(--color-primary-700)', marginBottom: 4 }}>
                                                ✅ Next steps
                                            </div>
                                            <ul style={{ paddingLeft: 'var(--space-5)', display: 'flex', flexDirection: 'column', gap: 4 }}>
                                                {session.actions.map((a, i) => (
                                                    <li key={i} style={{ fontSize: 'var(--text-sm)', color: 'var(--color-text-sub)' }}>{a}</li>
                                                ))}
                                            </ul>
                                        </div>
                                    )}

                                    {/* Delete */}
                                    {confirmDelete === session.id ? (
                                        <div style={{ display: 'flex', gap: 'var(--space-2)' }}>
                                            <button className="gs-btn gs-btn-danger" style={{ fontSize: 12, padding: '6px 14px' }} onClick={() => handleDelete(session.id)} aria-label="Confirm delete session">
                                                Yes, delete
                                            </button>
                                            <button className="gs-btn gs-btn-ghost" style={{ fontSize: 12 }} onClick={() => setConfirmDelete(null)} aria-label="Cancel delete">
                                                Cancel
                                            </button>
                                        </div>
                                    ) : (
                                        <button
                                            className="gs-btn gs-btn-ghost"
                                            style={{ fontSize: 12, color: 'var(--color-error)', borderColor: '#FECACA' }}
                                            onClick={() => setConfirmDelete(session.id)}
                                            aria-label="Delete this session"
                                        >
                                            🗑 Delete session
                                        </button>
                                    )}
                                </div>
                            )}
                        </article>
                    ))}
                </div>
            </div>

            <BottomNav active="journal" />
        </div>
    )
}
