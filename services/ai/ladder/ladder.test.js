/**
 * Guru Sahayak – Questioning Ladder unit tests (GS-028)
 * Run with: node --test services/ai/ladder/ladder.test.js
 * (Node.js 18+ built-in test runner)
 */
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
    STAGES, LADDER,
    buildLadderPrompt,
    advanceLadder,
    nextStage,
    isLadderComplete,
} from './questioningLadder.js'

// ─── LADDER config integrity ──────────────────────────────────────────────────
describe('LADDER config', () => {
    it('has exactly 7 stages', () => {
        assert.equal(STAGES.length, 7)
        assert.equal(LADDER.length, 7)
    })

    it('every stage has required fields', () => {
        for (const stage of LADDER) {
            assert.ok(stage.key, `${stage.key}: missing key`)
            assert.ok(stage.goal, `${stage.key}: missing goal`)
            assert.ok(stage.defaultQuestion, `${stage.key}: missing defaultQuestion`)
            assert.ok(Array.isArray(stage.skipPhrases), `${stage.key}: skipPhrases must be array`)
            assert.ok(Array.isArray(stage.advanceSignals), `${stage.key}: advanceSignals must be array`)
        }
    })

    it('STAGES keys match LADDER keys', () => {
        const ladderKeys = LADDER.map((l) => l.key)
        assert.deepEqual(STAGES, ladderKeys)
    })
})

// ─── buildLadderPrompt ────────────────────────────────────────────────────────
describe('buildLadderPrompt', () => {
    it('includes stage name and goal', () => {
        const prompt = buildLadderPrompt('clarify')
        assert.ok(prompt.includes('CLARIFY'))
        assert.ok(prompt.includes('Stage 1/7'))
    })

    it('injects prior context messages', () => {
        const prompt = buildLadderPrompt('emotions', ['I feel stuck at work'])
        assert.ok(prompt.includes('stuck at work'))
    })

    it('returns empty string for unknown stage', () => {
        assert.equal(buildLadderPrompt('unknown_stage'), '')
    })
})

// ─── advanceLadder ────────────────────────────────────────────────────────────
describe('advanceLadder', () => {
    it('advances on explicit skip phrase', () => {
        const { advance, reason } = advanceLadder('context', 'skip')
        assert.equal(advance, true)
        assert.match(reason, /skip/)
    })

    it('stays on stage for very short response', () => {
        const { advance } = advanceLadder('clarify', 'yes')
        assert.equal(advance, false)
    })

    it('advances when advance signal is present', () => {
        const { advance, reason } = advanceLadder('clarify', 'The problem is that I keep procrastinating every day')
        assert.equal(advance, true)
        assert.match(reason, /advance signal/)
    })

    it('advances for a substantial response even without signal', () => {
        const { advance } = advanceLadder('beliefs', 'I am not sure exactly but I have this vague sense that things are not going the way I want')
        assert.equal(advance, true)
    })

    it('handles unknown stage gracefully', () => {
        const { advance } = advanceLadder('nonexistent', 'some response')
        assert.equal(advance, true)
    })
})

// ─── nextStage ────────────────────────────────────────────────────────────────
describe('nextStage', () => {
    it('returns the next stage for early stages', () => {
        assert.equal(nextStage('clarify'), 'context')
        assert.equal(nextStage('context'), 'timeline')
        assert.equal(nextStage('emotions'), 'beliefs')
    })

    it('returns null at the final stage', () => {
        assert.equal(nextStage('next_step'), null)
    })

    it('returns null for unknown stages', () => {
        assert.equal(nextStage('unknown'), null)
    })
})

// ─── isLadderComplete ─────────────────────────────────────────────────────────
describe('isLadderComplete', () => {
    it('returns true only at next_step', () => {
        assert.equal(isLadderComplete('next_step'), true)
        assert.equal(isLadderComplete('beliefs'), false)
        assert.equal(isLadderComplete('clarify'), false)
    })

    it('returns true for unknown stage (fail-safe)', () => {
        assert.equal(isLadderComplete('garbage'), true)
    })
})
