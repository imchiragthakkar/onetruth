import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuthStore } from '../store/useAuthStore'
import { useSessionStore } from '../store/useSessionStore'
import { BottomNav } from './Home'

export default function PrivacySettings() {
    const navigate = useNavigate()
    const { user, profile, saveProfile, signOut } = useAuthStore()
    const { deleteAllSessions } = useSessionStore()

    const [deleteStep, setDeleteStep] = useState(0)   // 0=idle, 1=confirm, 2=done
    const [memoryEnabled, setMemory] = useState(profile?.memoryEnabled ?? true)
    const [exporting, setExporting] = useState(false)
    const [exportDone, setExportDone] = useState(false)
    const [deleting, setDeleting] = useState(false)

    const handleToggleMemory = async (val) => {
        setMemory(val)
        await saveProfile({ memoryEnabled: val })
    }

    const handleExport = async () => {
        setExporting(true)
        // Trigger API export job (placeholder — endpoint wired in GS-019/GS-022)
        await new Promise((r) => setTimeout(r, 1800))
        setExporting(false)
        setExportDone(true)
        setTimeout(() => setExportDone(false), 4000)
    }

    const handleDeleteAll = async () => {
        if (deleteStep === 0) { setDeleteStep(1); return }
        setDeleting(true)
        await deleteAllSessions(user?.uid)
        await saveProfile({ memoryEnabled: false })
        setDeleting(false)
        setDeleteStep(2)
    }

    return (
        <div className="gs-page">
            <div className="gs-page-content gs-container" style={{ paddingTop: 'var(--space-8)' }}>
                {/* Header */}
                <button
                    onClick={() => navigate('/home')}
                    aria-label="Back to home"
                    style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--color-primary-600)', fontSize: 'var(--text-sm)', marginBottom: 'var(--space-4)', display: 'flex', alignItems: 'center', gap: 4 }}
                >
                    ← Back
                </button>
                <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 'var(--text-h2)', fontWeight: 700, marginBottom: 'var(--space-2)' }}>
                    ⚙️ Privacy & Data
                </h1>
                <p style={{ color: 'var(--color-text-muted)', fontSize: 'var(--text-sm)', marginBottom: 'var(--space-8)' }}>
                    You are in control of your data.
                </p>

                <div className="gs-stack gs-stack-6">
                    {/* ── Memory toggle ─────────────────────────────────────────── */}
                    <section className="gs-card" aria-labelledby="memory-section">
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <div>
                                <div id="memory-section" style={{ fontWeight: 600 }}>🧠 Memory & Personalisation</div>
                                <div style={{ fontSize: 'var(--text-sm)', color: 'var(--color-text-muted)', marginTop: 4 }}>
                                    Allows Guru Sahayak to remember past sessions for better guidance
                                </div>
                            </div>
                            <button
                                role="switch"
                                aria-checked={memoryEnabled}
                                aria-label="Toggle memory and personalisation"
                                onClick={() => handleToggleMemory(!memoryEnabled)}
                                style={{
                                    width: 48, height: 28, borderRadius: 14,
                                    background: memoryEnabled ? 'var(--color-primary-600)' : 'var(--color-neutral-200)',
                                    border: 'none', cursor: 'pointer', position: 'relative',
                                    transition: 'background var(--dur-normal) ease', flexShrink: 0, marginLeft: 'var(--space-4)',
                                }}
                            >
                                <span
                                    style={{
                                        position: 'absolute', top: 2, left: memoryEnabled ? 22 : 2,
                                        width: 24, height: 24, borderRadius: '50%', background: '#fff',
                                        boxShadow: '0 1px 3px rgba(0,0,0,.2)',
                                        transition: 'left var(--dur-normal) ease',
                                    }}
                                    aria-hidden="true"
                                />
                            </button>
                        </div>
                        {!memoryEnabled && (
                            <p role="status" style={{ marginTop: 'var(--space-3)', fontSize: 12, color: 'var(--color-warning)', background: '#FEFCE8', border: '1px solid #FDE68A', borderRadius: 'var(--radius-sm)', padding: '8px 12px' }}>
                                Memory is off. Guru Sahayak won't personalise responses based on past sessions.
                            </p>
                        )}
                    </section>

                    {/* ── Export ────────────────────────────────────────────────── */}
                    <section className="gs-card" aria-labelledby="export-section">
                        <div id="export-section" style={{ fontWeight: 600, marginBottom: 4 }}>📥 Export My Data</div>
                        <p style={{ fontSize: 'var(--text-sm)', color: 'var(--color-text-muted)', marginBottom: 'var(--space-4)' }}>
                            Download a copy of all your conversations and account data as a JSON file. A secure link will be emailed to you.
                        </p>
                        {exportDone ? (
                            <p role="status" style={{ color: 'var(--color-success)', fontSize: 'var(--text-sm)', fontWeight: 600 }}>
                                ✓ Export requested — check your email within a few minutes.
                            </p>
                        ) : (
                            <button
                                className="gs-btn gs-btn-ghost"
                                onClick={handleExport}
                                disabled={exporting}
                                aria-label="Request data export"
                            >
                                {exporting ? 'Requesting…' : 'Request Export →'}
                            </button>
                        )}
                    </section>

                    {/* ── Delete all ────────────────────────────────────────────── */}
                    <section className="gs-card" aria-labelledby="delete-section" style={deleteStep === 1 ? { border: '1px solid var(--color-crisis-border)', background: 'var(--color-crisis-bg)' } : {}}>
                        <div id="delete-section" style={{ fontWeight: 600, marginBottom: 4, color: deleteStep === 1 ? 'var(--color-crisis-text)' : 'var(--color-text)' }}>
                            🗑️ Delete All Conversations
                        </div>
                        <p style={{ fontSize: 'var(--text-sm)', color: 'var(--color-text-muted)', marginBottom: 'var(--space-4)' }}>
                            {deleteStep === 1
                                ? 'Are you sure? This is permanent and cannot be undone.'
                                : 'Permanently removes all your session history.'}
                        </p>
                        {deleteStep === 2 ? (
                            <p role="status" style={{ color: 'var(--color-success)', fontSize: 'var(--text-sm)', fontWeight: 600 }}>✓ All conversations have been deleted.</p>
                        ) : (
                            <div style={{ display: 'flex', gap: 'var(--space-2)' }}>
                                <button
                                    className="gs-btn gs-btn-danger"
                                    onClick={handleDeleteAll}
                                    disabled={deleting}
                                    aria-label={deleteStep === 0 ? 'Delete all conversations' : 'Confirm delete all conversations'}
                                >
                                    {deleting ? 'Deleting…' : deleteStep === 0 ? 'Delete All' : 'Yes, delete everything'}
                                </button>
                                {deleteStep === 1 && (
                                    <button className="gs-btn gs-btn-ghost" onClick={() => setDeleteStep(0)} aria-label="Cancel deletion">
                                        Cancel
                                    </button>
                                )}
                            </div>
                        )}
                    </section>

                    {/* ── Sign out ──────────────────────────────────────────────── */}
                    <button
                        className="gs-btn gs-btn-ghost gs-btn-full"
                        onClick={async () => { await signOut(); navigate('/') }}
                        aria-label="Sign out"
                        style={{ color: 'var(--color-text-muted)', borderColor: 'var(--color-border)' }}
                    >
                        Sign Out
                    </button>
                </div>
            </div>

            <BottomNav active="settings" />
        </div>
    )
}
