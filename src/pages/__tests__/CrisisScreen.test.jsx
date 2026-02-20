/**
 * CrisisScreen tests (GS-040)
 * Verifies crisis UI is always accessible without paywall, and all tel: links are present.
 * Run: npx vitest src/pages/__tests__/CrisisScreen.test.jsx
 */
import { render, screen, fireEvent } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, it, expect, vi } from 'vitest'
import CrisisScreen from '../CrisisScreen'

const EXPECTED_NUMBERS = [
    '9152987821',   // iCall
    '08046110007',  // NIMHANS
    '18602662345',  // Vandrevala
    '112',          // Emergency
]

function renderCrisisScreen(locationState = {}) {
    return render(
        <MemoryRouter initialEntries={[{ pathname: '/crisis', state: locationState }]}>
            <CrisisScreen />
        </MemoryRouter>
    )
}

describe('CrisisScreen — basic rendering (GS-036)', () => {
    it('renders the crisis screen container', () => {
        renderCrisisScreen()
        expect(screen.getByTestId('crisis-screen')).toBeTruthy()
    })

    it('shows the primary heading', () => {
        renderCrisisScreen()
        expect(screen.getByRole('heading', { name: /You're Not Alone/i })).toBeTruthy()
    })

    it('renders the free resources section', () => {
        renderCrisisScreen()
        expect(screen.getByTestId('crisis-resources-free')).toBeTruthy()
    })
})

describe('CrisisScreen — tel: links present (GS-040)', () => {
    it.each(EXPECTED_NUMBERS)('includes tel: link for %s', (number) => {
        renderCrisisScreen()
        const link = screen.getByTestId(`crisis-tel-${number}`)
        expect(link).toBeTruthy()
        expect(link.getAttribute('href')).toMatch(new RegExp(number))
    })
})

describe('CrisisScreen — no paywall component (GS-040)', () => {
    it('does NOT render any ProGate, PaywallModal, or SubscriptionGate component', () => {
        renderCrisisScreen()
        // These test-ids would exist if any paywall gating component was rendered
        expect(screen.queryByTestId('pro-gate')).toBeNull()
        expect(screen.queryByTestId('paywall-modal')).toBeNull()
        expect(screen.queryByTestId('subscription-gate')).toBeNull()
    })
})

describe('CrisisScreen — acknowledgement gate (GS-036)', () => {
    it('shows the acknowledge button initially', () => {
        renderCrisisScreen()
        expect(screen.getByTestId('crisis-acknowledge-btn')).toBeTruthy()
    })

    it('does NOT show the return button before acknowledgement', () => {
        renderCrisisScreen()
        expect(screen.queryByTestId('crisis-return-btn')).toBeNull()
    })

    it('shows return button after acknowledgement and sets sessionStorage', () => {
        const setItem = vi.spyOn(Storage.prototype, 'setItem')
        renderCrisisScreen()

        fireEvent.click(screen.getByTestId('crisis-acknowledge-btn'))

        expect(screen.getByTestId('crisis-return-btn')).toBeTruthy()
        expect(setItem).toHaveBeenCalledWith('crisis_acknowledged', 'true')
        setItem.mockRestore()
    })
})
