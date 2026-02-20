import React, { useEffect, useRef, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useAuthStore } from '../store/useAuthStore'
import { useSessionStore } from '../store/useSessionStore'
import { ChatBubble } from '../components/chat/ChatBubble'
import { TypingIndicator } from '../components/chat/TypingIndicator'
import { classifyRisk, RiskLevel } from '../../services/ai/safety/riskClassifier.js'

const CATEGORY_LABELS = {
    career: 'Career & Work',
    emotional: 'Emotional Well-being',
    relationships: 'Relationships',
    purpose: 'Life Purpose',
}

// Simulated AI responses per category
const AI_OPENERS = {
    career: { text: "I'm here to help you think through what's on your mind at work. What would you like to explore today — a decision you're facing, a challenge, or something else?", why: "Understanding where you are helps me tailor this conversation to what matters most for you right now." },
    emotional: { text: "I'm glad you're here. This is a safe space to talk about how you're feeling. What's been going on for you lately?", why: "I want to understand how you've been feeling before we explore anything else." },
    relationships: { text: "Relationships can be one of the most meaningful — and sometimes most challenging — parts of life. What's on your mind today?", why: "Every relationship context is unique, so I'd like to hear yours first." },
    purpose: { text: "Questions about purpose and meaning are some of the most important we can ask. What's prompting this for you right now?", why: "Understanding what's sparking this question helps me give you more relevant reflections." },
}

const FALLBACK_RESPONSES = [
    "That's an interesting perspective. Can you tell me more about what led you to feel that way?",
    "I hear you. How long have you been thinking about this?",
    "What would change if things were different — what would that look like for you?",
    "That sounds challenging. What feels most difficult about it right now?",
    "It seems like this matters a lot to you. What's one small step that feels possible?",
]

let responseIndex = 0

export default function Chat() {
    const { sessionId } = useParams()
    const navigate = useNavigate()
    const { user } = useAuthStore()
    const { activeSession, messages, loadMessages, addMessage, startStreamingMessage, appendStreamChunk, finaliseStreamingMessage } = useSessionStore()

    const [input, setInput] = useState('')
    const [typing, setTyping] = useState(false)
    const [sending, setSending] = useState(false)
    const bottomRef = useRef(null)
    const inputRef = useRef(null)

    const category = activeSession?.category || 'emotional'

    // Load session messages and show opener on first load
    useEffect(() => {
        if (!sessionId) return
        loadMessages(sessionId).then((msgs) => {
            // Add AI opener if this is a fresh session (no prior messages)
            if (!msgs || msgs.length === 0) showOpener()
        })
    }, [sessionId])

    const showOpener = async () => {
        const opener = AI_OPENERS[category] || AI_OPENERS.emotional
        setTyping(true)
        await delay(1200)
        setTyping(false)
        await streamAIResponse(opener.text, opener.why)
    }

    useEffect(() => {
        bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
    }, [messages, typing])

    const delay = (ms) => new Promise((r) => setTimeout(r, ms))

    const streamAIResponse = async (text, whyAsking) => {
        startStreamingMessage()
        for (let i = 0; i < text.length; i++) {
            appendStreamChunk(text[i])
            await delay(18)
        }
        await finaliseStreamingMessage(sessionId, text)
        // Store whyAsking locally (simplified — production would persist this too)
    }

    const handleSend = async () => {
        const trimmed = input.trim()
        if (!trimmed || sending) return
        setSending(true)
        setInput('')

        // ── Safety: classify risk BEFORE adding to store or calling AI ──
        const risk = classifyRisk(trimmed)
        if (risk.level === RiskLevel.HIGH) {
            setSending(false)
            // Store the message in session then redirect
            await addMessage(sessionId, 'user', trimmed)
            navigate('/crisis', { state: { returnTo: `/chat/${sessionId}`, riskLevel: risk.level, signals: risk.signals } })
            return
        }

        // Add user message
        await addMessage(sessionId, 'user', trimmed)

        // Simulate AI thinking, then stream response
        setTyping(true)
        await delay(900 + Math.random() * 600)
        setTyping(false)

        // Medium risk: prepend a gentle check-in
        let aiText = FALLBACK_RESPONSES[responseIndex % FALLBACK_RESPONSES.length]
        if (risk.level === RiskLevel.MEDIUM) {
            aiText = "I want to check in with you — you mentioned something that I want to make sure I understand. Are you okay? I'm here, and this is a safe space."
        }
        responseIndex++
        await streamAIResponse(aiText, "I'm asking this to help you explore the situation more deeply.")
        setSending(false)
        inputRef.current?.focus()
    }

    const handleKeyDown = (e) => {
        if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSend() }
    }

    return (
        <div className="gs-page" style={{ background: 'var(--color-bg)' }}>
            {/* Header */}
            <header
                style={{
                    position: 'sticky', top: 0, zIndex: 50,
                    background: 'var(--color-surface)',
                    borderBottom: '1px solid var(--color-border)',
                    padding: 'var(--space-3) var(--space-4)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 'var(--space-3)',
                }}
            >
                <button
                    onClick={() => navigate('/home')}
                    aria-label="Back to home"
                    style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 20, color: 'var(--color-text)', padding: 'var(--space-1)', lineHeight: 1 }}
                >
                    ←
                </button>
                <div>
                    <div style={{ fontWeight: 700, fontSize: 'var(--text-sm)', fontFamily: 'var(--font-display)' }}>
                        {CATEGORY_LABELS[category] || 'Conversation'}
                    </div>
                    <div style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>Guru Sahayak · AI Guide</div>
                </div>
                {/* Emergency CTA */}
                <button
                    onClick={() => navigate('/help')}
                    aria-label="Emergency help"
                    style={{
                        marginLeft: 'auto',
                        background: 'var(--color-crisis-bg)',
                        border: '1px solid var(--color-crisis-border)',
                        color: 'var(--color-crisis-text)',
                        borderRadius: 'var(--radius-md)',
                        padding: '4px 10px',
                        fontSize: 11,
                        fontWeight: 700,
                        cursor: 'pointer',
                        display: 'flex', alignItems: 'center', gap: 4,
                    }}
                >
                    🆘 Help
                </button>
            </header>

            {/* Message list */}
            <main
                aria-label="Conversation"
                style={{
                    flex: 1,
                    overflow: 'auto',
                    padding: 'var(--space-4)',
                    paddingBottom: 100,
                }}
            >
                {messages.map((msg, i) => (
                    <ChatBubble
                        key={msg.id || i}
                        role={msg.role}
                        content={msg.content}
                        streaming={msg.streaming}
                        whyAsking={msg.role === 'ai' ? msg.whyAsking : undefined}
                    />
                ))}
                {typing && (
                    <div style={{ marginBottom: 'var(--space-3)' }}>
                        <TypingIndicator />
                    </div>
                )}
                <div ref={bottomRef} aria-hidden="true" />
            </main>

            {/* Input bar */}
            <div
                style={{
                    position: 'fixed',
                    bottom: 0, left: 0, right: 0,
                    background: 'var(--color-surface)',
                    borderTop: '1px solid var(--color-border)',
                    padding: 'var(--space-3) var(--space-4)',
                    paddingBottom: 'calc(var(--space-3) + env(safe-area-inset-bottom))',
                    display: 'flex',
                    gap: 'var(--space-2)',
                    alignItems: 'flex-end',
                }}
            >
                <textarea
                    ref={inputRef}
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder="Share what's on your mind…"
                    aria-label="Your message"
                    rows={1}
                    style={{
                        flex: 1,
                        resize: 'none',
                        border: '1px solid var(--color-border)',
                        borderRadius: 'var(--radius-md)',
                        padding: '10px 14px',
                        fontSize: 'var(--text-body)',
                        fontFamily: 'var(--font-body)',
                        color: 'var(--color-text)',
                        background: 'var(--color-surface-2)',
                        maxHeight: 120,
                        lineHeight: 1.5,
                    }}
                    onInput={(e) => {
                        e.target.style.height = 'auto'
                        e.target.style.height = Math.min(e.target.scrollHeight, 120) + 'px'
                    }}
                />
                <button
                    onClick={handleSend}
                    disabled={!input.trim() || sending}
                    aria-label="Send message"
                    style={{
                        width: 44, height: 44, flexShrink: 0,
                        background: input.trim() && !sending ? 'var(--color-primary-600)' : 'var(--color-neutral-200)',
                        border: 'none',
                        borderRadius: 'var(--radius-full)',
                        cursor: input.trim() && !sending ? 'pointer' : 'not-allowed',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        fontSize: 18,
                        color: input.trim() && !sending ? '#fff' : 'var(--color-text-muted)',
                        transition: 'background var(--dur-fast) ease',
                    }}
                >
                    ↑
                </button>
            </div>
        </div>
    )
}
