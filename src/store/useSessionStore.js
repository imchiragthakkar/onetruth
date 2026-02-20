import { create } from 'zustand'
import {
    collection, doc, addDoc, getDocs, getDoc, deleteDoc, setDoc,
    query, where, orderBy, serverTimestamp, updateDoc
} from 'firebase/firestore'
import { db } from '../lib/firebase'

export const useSessionStore = create((set, get) => ({
    sessions: [],
    activeSession: null,
    messages: [],
    streamingContent: '',   // accumulated streaming text
    loading: false,

    // ─── Sessions ──────────────────────────────────────────────────────────────
    loadSessions: async (uid) => {
        set({ loading: true })
        try {
            const q = query(
                collection(db, 'sessions'),
                where('uid', '==', uid),
                orderBy('createdAt', 'desc'),
            )
            const snap = await getDocs(q)
            const sessions = snap.docs.map((d) => ({ id: d.id, ...d.data() }))
            set({ sessions })
        } catch (e) {
            console.error('loadSessions', e)
        } finally {
            set({ loading: false })
        }
    },

    createSession: async (uid, category) => {
        const ref = await addDoc(collection(db, 'sessions'), {
            uid,
            category,
            createdAt: serverTimestamp(),
            summary: null,
            rootCause: null,
            actions: [],
        })
        const session = { id: ref.id, uid, category }
        set((s) => ({
            sessions: [session, ...s.sessions],
            activeSession: session,
            messages: [],
        }))
        return ref.id
    },

    deleteSession: async (sessionId) => {
        await deleteDoc(doc(db, 'sessions', sessionId))
        set((s) => ({
            sessions: s.sessions.filter((s) => s.id !== sessionId),
            activeSession: s.activeSession?.id === sessionId ? null : s.activeSession,
            messages: s.activeSession?.id === sessionId ? [] : s.messages,
        }))
    },

    deleteAllSessions: async (uid) => {
        if (!uid) return
        const q = query(collection(db, 'sessions'), where('uid', '==', uid))
        const snap = await getDocs(q)
        await Promise.all(snap.docs.map((d) => deleteDoc(d.ref)))
        set({ sessions: [], activeSession: null, messages: [] })
    },

    // ─── Messages ──────────────────────────────────────────────────────────────
    loadMessages: async (sessionId) => {
        const q = query(collection(db, 'sessions', sessionId, 'messages'), orderBy('createdAt', 'asc'))
        const snap = await getDocs(q)
        const messages = snap.docs.map((d) => ({ id: d.id, ...d.data() }))
        set({ messages })
        return messages
    },

    addMessage: async (sessionId, role, content) => {
        const ref = await addDoc(collection(db, 'sessions', sessionId, 'messages'), {
            role,
            content,
            createdAt: serverTimestamp(),
        })
        const msg = { id: ref.id, role, content, createdAt: new Date() }
        set((s) => ({ messages: [...s.messages, msg] }))
        return ref.id
    },

    // ─── Streaming ─────────────────────────────────────────────────────────────
    // Add a placeholder streaming AI bubble
    startStreamingMessage: () => {
        const streaming = { id: '__streaming__', role: 'ai', content: '', streaming: true }
        set((s) => ({
            messages: [...s.messages, streaming],
            streamingContent: '',
        }))
    },

    // Append one character / chunk to the streaming bubble
    appendStreamChunk: (chunk) => {
        set((s) => {
            const content = s.streamingContent + chunk
            const messages = s.messages.map((m) =>
                m.id === '__streaming__' ? { ...m, content } : m
            )
            return { messages, streamingContent: content }
        })
    },

    // Replace streaming bubble with persisted message
    finaliseStreamingMessage: async (sessionId, fullText, whyAsking) => {
        const ref = await addDoc(collection(db, 'sessions', sessionId, 'messages'), {
            role: 'ai',
            content: fullText,
            whyAsking: whyAsking || null,
            createdAt: serverTimestamp(),
        })
        const msg = { id: ref.id, role: 'ai', content: fullText, whyAsking, createdAt: new Date() }
        set((s) => ({
            messages: s.messages.filter((m) => m.id !== '__streaming__').concat(msg),
            streamingContent: '',
        }))
        return ref.id
    },
}))
