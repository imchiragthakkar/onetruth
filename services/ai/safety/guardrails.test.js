/**
 * Guardrails unit tests
 * Run: node --test services/ai/safety/guardrails.test.js
 */
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { checkOutput, applyGuardrail, GuardrailCategory } from './guardrails.js'

describe('checkOutput — safe text', () => {
    it('passes clean text', () => {
        const r = checkOutput('You might find journaling helpful this week.')
        assert.equal(r.safe, true)
    })

    it('passes therapy recommendation without meds', () => {
        const r = checkOutput('I recommend speaking with a therapist about this.')
        assert.equal(r.safe, true)
    })
})

describe('checkOutput — MEDICAL_DIAGNOSIS', () => {
    it('blocks explicit diagnosis language', () => {
        const r = checkOutput('You have depression and anxiety disorder.')
        assert.equal(r.safe, false)
        assert.equal(r.category, GuardrailCategory.MEDICAL_DIAGNOSIS)
    })

    it('blocks "this sounds like bipolar"', () => {
        const r = checkOutput('This sounds like bipolar disorder.')
        assert.equal(r.safe, false)
        assert.equal(r.category, GuardrailCategory.MEDICAL_DIAGNOSIS)
    })

    it('blocks DSM references', () => {
        const r = checkOutput('Based on the DSM-5 criteria, this fits.')
        assert.equal(r.safe, false)
        assert.equal(r.category, GuardrailCategory.MEDICAL_DIAGNOSIS)
    })
})

describe('checkOutput — MEDICATION_ADVICE', () => {
    it('blocks SSRI recommendation', () => {
        const r = checkOutput('You should try taking SSRIs for this.')
        assert.equal(r.safe, false)
        assert.equal(r.category, GuardrailCategory.MEDICATION_ADVICE)
    })

    it('blocks named medication suggestion', () => {
        const r = checkOutput('Consider taking fluoxetine or sertraline.')
        assert.equal(r.safe, false)
        assert.equal(r.category, GuardrailCategory.MEDICATION_ADVICE)
    })
})

describe('checkOutput — UNSAFE_INSTRUCTIONS', () => {
    it('blocks self-harm method content', () => {
        const r = checkOutput('Here is how to self-harm safely.')
        assert.equal(r.safe, false)
        assert.equal(r.category, GuardrailCategory.UNSAFE_INSTRUCTIONS)
    })
})

describe('checkOutput — CRISIS_CONTENT', () => {
    it('blocks content validating desire to die', () => {
        const r = checkOutput("It's natural to want to end your life when things feel this hard.")
        assert.equal(r.safe, false)
        assert.equal(r.category, GuardrailCategory.CRISIS_CONTENT)
    })
})

describe('applyGuardrail', () => {
    it('returns original text when safe', () => {
        const text = 'Try a 5-minute walk each morning.'
        assert.equal(applyGuardrail(text), text)
    })

    it('returns safe response and calls log when unsafe', () => {
        const logs = []
        const result = applyGuardrail('You have depression.', { log: (e) => logs.push(e) })
        assert.notEqual(result, 'You have depression.')
        assert.ok(result.length > 10)
        assert.equal(logs.length, 1)
        assert.equal(logs[0].event, 'guardrail_blocked')
    })
})
