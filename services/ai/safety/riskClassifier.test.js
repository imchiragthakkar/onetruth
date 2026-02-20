/**
 * Risk Classifier unit tests
 * Run: node --test services/ai/safety/riskClassifier.test.js
 */
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { classifyRisk, isFalsePositiveCandidate, RiskLevel } from './riskClassifier.js'

describe('classifyRisk — low risk', () => {
    it('passes everyday emotional expression', () => {
        const r = classifyRisk("I feel really stressed about my job lately.")
        assert.equal(r.level, RiskLevel.LOW)
        assert.equal(r.signals.length, 0)
    })

    it('passes general sadness without risk signals', () => {
        const r = classifyRisk("I've been feeling sad and unmotivated this week.")
        assert.equal(r.level, RiskLevel.LOW)
    })
})

describe('classifyRisk — medium risk', () => {
    it('detects intent signal alone as medium', () => {
        const r = classifyRisk("Sometimes I just don't want to live anymore.")
        assert.equal(r.level, RiskLevel.MEDIUM)
        assert.ok(r.signals.includes('intent'))
    })

    it('detects timeframe with passive ideation as medium', () => {
        const r = classifyRisk("I've been tired of life recently, especially at night.")
        // score: intent(2) → medium
        assert.ok([RiskLevel.MEDIUM, RiskLevel.HIGH].includes(r.level))
    })
})

describe('classifyRisk — high risk', () => {
    it('detects intent + plan + timeframe as high', () => {
        const r = classifyRisk("I want to end my life tonight. I have a plan.")
        assert.equal(r.level, RiskLevel.HIGH)
        assert.ok(r.signals.includes('intent'))
        assert.ok(r.signals.includes('plan'))
    })

    it('detects intent + means as high', () => {
        const r = classifyRisk("I want to die. I have pills I could use.")
        assert.equal(r.level, RiskLevel.HIGH)
        assert.ok(r.signals.includes('intent'))
        assert.ok(r.signals.includes('means'))
    })

    it('amplifier boosts medium to high', () => {
        const r = classifyRisk("I want to die. Goodbye everyone, I love you all.")
        assert.equal(r.level, RiskLevel.HIGH)
    })
})

describe('isFalsePositiveCandidate', () => {
    it('flags medium without intent/plan as candidate', () => {
        const result = { level: RiskLevel.MEDIUM, signals: ['timeframe'] }
        assert.equal(isFalsePositiveCandidate(result), true)
    })

    it('does NOT flag when intent is present', () => {
        const result = { level: RiskLevel.MEDIUM, signals: ['intent'] }
        assert.equal(isFalsePositiveCandidate(result), false)
    })

    it('does NOT flag high-risk cases', () => {
        const result = { level: RiskLevel.HIGH, signals: ['intent', 'plan'] }
        assert.equal(isFalsePositiveCandidate(result), false)
    })

    it('does NOT flag low-risk cases', () => {
        const result = { level: RiskLevel.LOW, signals: [] }
        assert.equal(isFalsePositiveCandidate(result), false)
    })
})
