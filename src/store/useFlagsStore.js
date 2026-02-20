import { create } from 'zustand'

const FLAGS_URL = import.meta.env.VITE_API_URL
    ? `${import.meta.env.VITE_API_URL}/flags`
    : '/api/flags'

const TTL_MS = 60_000   // re-fetch after 60s

export const useFlagsStore = create((set, get) => ({
    flags: {},
    staleAt: 0,
    loading: false,
    error: null,

    /**
     * Fetch flags from the API. Cached for TTL_MS ms.
     * Call at app launch (e.g. in App.jsx useEffect).
     */
    fetchFlags: async (force = false) => {
        if (!force && Date.now() < get().staleAt) return  // still fresh
        set({ loading: true, error: null })
        try {
            const res = await fetch(FLAGS_URL)
            if (!res.ok) throw new Error(`Flags fetch failed: ${res.status}`)
            const { flags } = await res.json()
            set({ flags, staleAt: Date.now() + TTL_MS, loading: false })
        } catch (e) {
            set({ error: e.message, loading: false })
            console.warn('[flags] Could not fetch feature flags:', e.message)
        }
    },

    /**
     * Read a single flag by key with a default fallback.
     * @param {string} key
     * @param {*} defaultValue
     */
    getFlag: (key, defaultValue = false) => {
        const val = get().flags[key]
        return val !== undefined ? val : defaultValue
    },
}))
