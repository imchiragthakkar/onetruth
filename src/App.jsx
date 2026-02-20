import React, { useEffect } from 'react'
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom'
import { useAuthStore } from './store/useAuthStore'

import Landing from './pages/Landing'
import Auth from './pages/Auth'
import Onboarding from './pages/Onboarding'
import Home from './pages/Home'
import Chat from './pages/Chat'
import Journal from './pages/Journal'
import PrivacySettings from './pages/PrivacySettings'
import Help from './pages/Help'

const NotFound = () => (
    <div style={{ padding: 80, textAlign: 'center' }}>
        <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 'var(--text-h2)' }}>404 — Page Not Found</h1>
        <a href="/" style={{ color: 'var(--color-primary-600)' }}>Go Home</a>
    </div>
)

// Auth guard: redirects unauthenticated users to /auth
function AuthRoute({ children }) {
    const { user, loading, profile } = useAuthStore()
    if (loading) return <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100dvh', fontSize: 32 }}>🌅</div>
    if (!user) return <Navigate to="/auth" replace />
    // Redirect to onboarding if user hasn't completed it
    if (profile !== null && !profile?.onboardingComplete) return <Navigate to="/onboarding" replace />
    return children
}

// Public-only route: redirects authenticated users away from auth/landing
function PublicRoute({ children }) {
    const { user, loading } = useAuthStore()
    if (loading) return null
    if (user) return <Navigate to="/home" replace />
    return children
}

function App() {
    const { initialize } = useAuthStore()

    useEffect(() => {
        const unsub = initialize()
        return () => unsub?.()
    }, [])

    return (
        <Router>
            <Routes>
                {/* Public */}
                <Route path="/" element={<PublicRoute><Landing /></PublicRoute>} />
                <Route path="/auth" element={<PublicRoute><Auth /></PublicRoute>} />

                {/* Auth required but pre-onboarding */}
                <Route path="/onboarding" element={<Onboarding />} />

                {/* Protected */}
                <Route path="/home" element={<AuthRoute><Home /></AuthRoute>} />
                <Route path="/chat/:sessionId" element={<AuthRoute><Chat /></AuthRoute>} />
                <Route path="/journal" element={<AuthRoute><Journal /></AuthRoute>} />
                <Route path="/settings/privacy" element={<AuthRoute><PrivacySettings /></AuthRoute>} />
                <Route path="/help" element={<AuthRoute><Help /></AuthRoute>} />

                <Route path="*" element={<NotFound />} />
            </Routes>
        </Router>
    )
}

export default App
