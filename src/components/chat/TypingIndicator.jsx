import React from 'react'

export function TypingIndicator() {
    return (
        <div
            aria-label="Guru Sahayak is thinking"
            role="status"
            style={{
                display: 'flex',
                alignItems: 'center',
                gap: 5,
                padding: '10px 16px',
                background: 'var(--color-surface)',
                border: '1px solid var(--color-border)',
                borderRadius: 'var(--radius-lg)',
                borderBottomLeftRadius: 4,
                width: 'fit-content',
                maxWidth: 80,
            }}
        >
            {[0, 1, 2].map((i) => (
                <span
                    key={i}
                    aria-hidden="true"
                    style={{
                        width: 8,
                        height: 8,
                        borderRadius: '50%',
                        background: 'var(--color-primary-400)',
                        animation: `gs-bounce 1.2s ease-in-out ${i * 0.2}s infinite`,
                    }}
                />
            ))}
            <style>{`
        @keyframes gs-bounce {
          0%, 60%, 100% { transform: translateY(0); opacity: .6; }
          30%            { transform: translateY(-6px); opacity: 1; }
        }
        @media (prefers-reduced-motion: reduce) {
          @keyframes gs-bounce { 0%, 100% { transform: none; } }
        }
      `}</style>
        </div>
    )
}
