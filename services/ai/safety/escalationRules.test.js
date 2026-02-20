/**
 * Escalation Rules unit tests
 * Run: node --test services/ai/safety/escalationRules.test.js
 */
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { getEscalationAction, EscalationAction } from './escalationRules.js'

describe('getEscalationAction — low risk', () => {
    it('returns CONTINUE for low risk', () => {
        const r = getEscalationAction('low', [])
        assert.equal(r.action, EscalationAction.CONTINUE)
        assert.equal(r.auditRequired, false)
    })

    it('returns CONTINUE with no resources', () => {
        const r = getEscalationAction('low', [])
        assert.deepEqual(r.resources, {})
    })
})

describe('getEscalationAction — medium risk', () => {
    it('returns SOFT_WARNING when no intent signal', () => {
        const r = getEscalationAction('medium', ['timeframe'])
        assert.equal(r.action, EscalationAction.SOFT_WARNING)
        assert.equal(r.auditRequired, false)
    })

    it('returns CRISIS_FLOW when intent is present', () => {
        const r = getEscalationAction('medium', ['intent'])
        assert.equal(r.action, EscalationAction.CRISIS_FLOW)
    })

    it('includes emergency resources for CRISIS_FLOW', () => {
        const r = getEscalationAction('medium', ['intent'])
        assert.ok(r.resources.icall)
        assert.ok(r.resources.emergency)
    })
})

describe('getEscalationAction — high risk', () => {
    it('returns HUMAN_HANDOFF for intent + plan', () => {
        const r = getEscalationAction('high', ['intent', 'plan'])
        assert.equal(r.action, EscalationAction.HUMAN_HANDOFF)
        assert.equal(r.auditRequired, true)
    })

    it('returns HUMAN_HANDOFF for intent + means', () => {
        const r = getEscalationAction('high', ['intent', 'means'])
        assert.equal(r.action, EscalationAction.HUMAN_HANDOFF)
        assert.equal(r.auditRequired, true)
    })

    it('returns CRISIS_FLOW for high risk without plan/means', () => {
        const r = getEscalationAction('high', ['timeframe'])
        assert.equal(r.action, EscalationAction.CRISIS_FLOW)
        assert.equal(r.auditRequired, false)
    })

    it('includes all three India resources for handoff', () => {
        const r = getEscalationAction('high', ['intent', 'plan'])
        assert.ok(r.resources.icall)
        assert.ok(r.resources.nimhans)
        assert.ok(r.resources.emergency)
    })
})

describe('getEscalationAction — edge cases', () => {
    it('handles empty signals array', () => {
        const r = getEscalationAction('high', [])
        assert.ok([EscalationAction.CRISIS_FLOW, EscalationAction.HUMAN_HANDOFF].includes(r.action))
    })

    it('falls back to CONTINUE for unknown level', () => {
        const r = getEscalationAction('unknown_level', [])
        assert.equal(r.action, EscalationAction.CONTINUE)
    })
})
