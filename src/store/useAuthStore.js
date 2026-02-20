import { create } from 'zustand'
import { auth, db } from '../lib/firebase'
import {
    signInWithEmailAndPassword,
    createUserWithEmailAndPassword,
    signOut as firebaseSignOut,
    onAuthStateChanged,
    GoogleAuthProvider,
    signInWithPopup,
    sendSignInLinkToEmail,
    isSignInWithEmailLink,
    signInWithEmailLink,
} from 'firebase/auth'
import { doc, getDoc, setDoc, updateDoc, serverTimestamp } from 'firebase/firestore'

const OTP_COOLDOWN_SECONDS = 60

const actionCodeSettings = {
    url: `${window.location.origin}/auth/verify`,
    handleCodeInApp: true,
}

export const useAuthStore = create((set, get) => ({
    user: null,
    profile: null,   // { ageBand, isMinor, onboardingComplete, consentVersion, consentAcceptedAt, memoryEnabled }
    loading: true,
    otpCooldown: 0,  // seconds remaining before next OTP allowed
    otpEmail: null,  // email waiting for link verification

    // ─── Initialise ────────────────────────────────────────────────────────────
    initialize: () => {
        const unsub = onAuthStateChanged(auth, async (user) => {
            if (user) {
                await get().loadProfile(user.uid)
            }
            set({ user, loading: false })
        })
        return unsub
    },

    // ─── Profile ───────────────────────────────────────────────────────────────
    loadProfile: async (uid) => {
        try {
            const snap = await getDoc(doc(db, 'users', uid))
            if (snap.exists()) {
                set({ profile: snap.data() })
            }
        } catch (e) {
            console.error('loadProfile failed', e)
        }
    },

    saveProfile: async (fields) => {
        const uid = get().user?.uid
        if (!uid) return
        await setDoc(doc(db, 'users', uid), fields, { merge: true })
        set((s) => ({ profile: { ...s.profile, ...fields } }))
    },

    completeOnboarding: async ({ ageBand, isMinor, consentVersion }) => {
        const uid = get().user?.uid
        if (!uid) return
        const profile = {
            ageBand,
            isMinor,
            onboardingComplete: true,
            consentVersion,
            consentAcceptedAt: serverTimestamp(),
            memoryEnabled: true,
        }
        await setDoc(doc(db, 'users', uid), profile, { merge: true })
        set({ profile })
    },

    // ─── Email + Password ──────────────────────────────────────────────────────
    signIn: async (email, password) => {
        await signInWithEmailAndPassword(auth, email, password)
    },

    signUp: async (email, password) => {
        await createUserWithEmailAndPassword(auth, email, password)
    },

    // ─── Magic Link (email OTP) ────────────────────────────────────────────────
    sendMagicLink: async (email) => {
        if (get().otpCooldown > 0) throw new Error('Please wait before requesting another link.')
        await sendSignInLinkToEmail(auth, email, actionCodeSettings)
        window.localStorage.setItem('gs_otp_email', email)
        set({ otpEmail: email })
        // Start countdown
        let remaining = OTP_COOLDOWN_SECONDS
        set({ otpCooldown: remaining })
        const interval = setInterval(() => {
            remaining -= 1
            set({ otpCooldown: remaining })
            if (remaining <= 0) clearInterval(interval)
        }, 1000)
    },

    verifyMagicLink: async () => {
        const href = window.location.href
        if (!isSignInWithEmailLink(auth, href)) throw new Error('Invalid sign-in link.')
        let email = window.localStorage.getItem('gs_otp_email')
        if (!email) throw new Error('Email not found. Please restart sign-in.')
        await signInWithEmailLink(auth, email, href)
        window.localStorage.removeItem('gs_otp_email')
    },

    // ─── Google ────────────────────────────────────────────────────────────────
    signInWithGoogle: async () => {
        const provider = new GoogleAuthProvider()
        await signInWithPopup(auth, provider)
    },

    // ─── Sign-out ──────────────────────────────────────────────────────────────
    signOut: async () => {
        await firebaseSignOut(auth)
        set({ user: null, profile: null })
    },
}))
