/**
 * Guru Sahayak – Age Adaptation Utility (GS-029 / GS-030)
 *
 * Adjusts final text output to match the user's age band vocabulary and sentence length.
 * NOTE: Full NLP rewriting is an LLM task — this module handles structural/heuristic
 * adaptations applied BEFORE or AFTER the LLM call.
 */

import { getRules } from '../rules/ageRules.js'

/**
 * Apply age-band adaptations to a single text string.
 * Currently: passive sentence-length capping and vocabulary notes.
 * In production this would call an LLM post-processing pass.
 *
 * @param {string} text
 * @param {'teen'|'young_adult'|'adult'|'elder'} ageBand
 * @param {1|2|3} [toneLevel]
 * @returns {string}
 */
export function adaptText(text, ageBand = 'adult', toneLevel = null) {
    const rules = getRules(ageBand, toneLevel)

    // Split into sentences and add a soft warning if any exceed the cap
    // (actual rewriting delegated to LLM with rules injected into system prompt)
    const sentences = text.match(/[^.!?]+[.!?]+/g) || [text]
    const adapted = sentences.map((s) => {
        const words = s.trim().split(/\s+/)
        // For teens: if a sentence exceeds the word cap, mark it so the LLM knows to shorten it
        // In a real pipeline this annotation is stripped before display
        return words.length > rules.maxSentenceWords
            ? `${s.trim()} [simplify-hint]`
            : s.trim()
    })

    return adapted.join(' ')
}

/**
 * Build an age-adaptation instruction string for injection into a formatter prompt.
 * @param {'teen'|'young_adult'|'adult'|'elder'} ageBand
 * @param {1|2|3} [toneLevel]
 * @returns {string}
 */
export function getAdaptationInstruction(ageBand = 'adult', toneLevel = null) {
    const rules = getRules(ageBand, toneLevel)
    return [
        `Write for a ${ageBand.replace('_', ' ')} user.`,
        `Vocabulary level: ${rules.vocabulary}.`,
        `Max sentence length: ${rules.maxSentenceWords} words.`,
        `Planning horizon: ${rules.planningHorizon}.`,
        rules.useAnalogies ? 'Use simple real-world analogies.' : 'Be direct; avoid unnecessary analogies.',
        !rules.includeSpiritual ? 'Skip the Spiritual View lens for this user.' : '',
    ].filter(Boolean).join(' ')
}
