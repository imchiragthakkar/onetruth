import React, { useState } from 'react'

export function ChatBubble({ role, content, whyAsking, streaming }) {
    const [open, setOpen] = useState(false)
    const isAI = role === 'ai'

    return (
        <div
            style={{
                display: 'flex',
                justifyContent: isAI ? 'flex-start' : 'flex-end',
                marginBottom: 'var(--space-3)',
            }}
        >
            <div style={{ maxWidth: '82%' }}>
                {/* Bubble */}
                <div
                    role="article"
                    aria-label={isAI ? 'Guru Sahayak response' : 'Your message'}
                    style={{
                        padding: '12px 16px',
                        borderRadius: 'var(--radius-lg)',
                        borderBottomLeftRadius: isAI ? 4 : 'var(--radius-lg)',
                        borderBottomRightRadius: isAI ? 'var(--radius-lg)' : 4,
                        background: isAI ? 'var(--color-surface)' : 'var(--color-primary-600)',
                        color: isAI ? 'var(--color-text)' : 'var(--color-on-primary)',
                        border: isAI ? '1px solid var(--color-border)' : 'none',
                        fontSize: 'var(--text-body)',
                        lineHeight: 1.6,
                        boxShadow: 'var(--shadow-1)',
                        position: 'relative',
                        /* streaming cursor */
                        ...(streaming && { borderRight: '2px solid var(--color-primary-400)' }),
                    }}
                >
                    {content || <span style={{ opacity: .4 }}>…</span>}
                </div>

                {/* "Why I'm asking" accordion — AI messages only */}
                {isAI && whyAsking && (
                    <div style={{ marginTop: 4 }}>
                        <button
                            onClick={() => setOpen((o) => !o)}
                            aria-expanded={open}
                            aria-label={open ? 'Hide why I asked this' : 'Show why I asked this'}
                            style={{
                                background: 'none',
                                border: 'none',
                                fontSize: 11,
                                color: 'var(--color-primary-600)',
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                gap: 4,
                                padding: '2px 4px',
                                fontFamily: 'var(--font-body)',
                            }}
                        >
                            <span aria-hidden="true">{open ? '▾' : '▸'}</span>
                            Why I'm asking
                        </button>
                        {open && (
                            <div
                                style={{
                                    background: 'var(--color-primary-50)',
                                    border: '1px solid var(--color-primary-200)',
                                    borderRadius: 'var(--radius-sm)',
                                    padding: '8px 12px',
                                    fontSize: 12,
                                    color: 'var(--color-primary-700)',
                                    lineHeight: 1.5,
                                    marginTop: 2,
                                    animation: 'fadeIn var(--dur-fast) ease',
                                }}
                            >
                                {whyAsking}
                            </div>
                        )}
                    </div>
                )}
            </div>
        </div>
    )
}
