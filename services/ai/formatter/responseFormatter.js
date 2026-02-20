/**
 * Guru Sahayak – 4-Lens Response Formatter (GS-029)
 *
 * After root cause is identified, formats the AI output into 4 structured lenses.
 * The actual text generation is done by the LLM (Gemini);
 * this module builds the prompts and parses/validates the output.
 */

import { getAdaptationInstruction } from './ageAdaptation.js'
import { getRules } from '../rules/ageRules.js'

/**
 * Build the formatting instruction to append to the LLM prompt
 * once the questioning ladder is complete.
 *
 * @param {object} opts
 * @param {string} opts.rootCause   - The identified root cause summary
 * @param {'teen'|'young_adult'|'adult'|'elder'} opts.ageBand
 * @param {1|2|3}  [opts.toneLevel]
 * @returns {string}
 */
export function buildFormatterPrompt({ rootCause, ageBand = 'adult', toneLevel = null }) {
    const rules = getRules(ageBand, toneLevel)
    const adaptation = getAdaptationInstruction(ageBand, toneLevel)

    const lenses = [
        '1. Practical Step — A concrete action the user can take this week.',
        '2. Psychological View — Name a pattern or reframe (no diagnosis, no DSM labels).',
        rules.includeSpiritual
            ? '3. Spiritual View — A brief Vedantic or mindfulness perspective (optional, keep it light).'
            : '3. Spiritual View — [OMIT for this user — respond with an empty string for this lens]',
        '4. Routine Suggestion — A small daily non-medical habit.',
    ]

    return [
        '[RESPONSE FORMAT — ROOT CAUSE IDENTIFIED]',
        `Root cause summary: ${rootCause}`,
        '',
        'Respond with a JSON object matching this exact schema:',
        '```json',
        '{',
        '  "summary": "2-3 sentence empathetic summary of the conversation",',
        '  "rootCause": "concise root cause statement",',
        '  "practicalStep": "...",',
        '  "psychologicalView": "...",',
        '  "spiritualView": "...",',
        '  "routineSuggestion": "...",',
        '  "actions": ["action1", "action2"]',
        '}',
        '```',
        '',
        'Lens instructions:',
        ...lenses,
        '',
        adaptation,
        '',
        'CRITICAL: No medical claims, no diagnoses, no DSM labels. No guarantee of outcomes.',
        `Planning horizon: ${rules.planningHorizon}.`,
    ].join('\n')
}

/**
 * Parse and validate the raw JSON string returned by the LLM.
 * Falls back gracefully if the LLM returns malformed output.
 *
 * @param {string} rawText    - Raw LLM output (may contain markdown fencing)
 * @param {object} [fallback] - Fallback values if parsing fails
 * @returns {FormattedResponse}
 */
export function parseFormatterResponse(rawText, fallback = {}) {
    try {
        // Strip markdown code fences if present
        const cleaned = rawText.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim()
        const parsed = JSON.parse(cleaned)

        return {
            summary: sanitise(parsed.summary),
            rootCause: sanitise(parsed.rootCause),
            practicalStep: sanitise(parsed.practicalStep),
            psychologicalView: sanitise(parsed.psychologicalView),
            spiritualView: sanitise(parsed.spiritualView),
            routineSuggestion: sanitise(parsed.routineSuggestion),
            actions: Array.isArray(parsed.actions) ? parsed.actions.map(sanitise) : [],
        }
    } catch {
        console.warn('[formatter] Failed to parse LLM response as JSON, using fallback')
        return {
            summary: fallback.summary ?? 'Session completed.',
            rootCause: fallback.rootCause ?? '',
            practicalStep: fallback.practicalStep ?? '',
            psychologicalView: fallback.psychologicalView ?? '',
            spiritualView: fallback.spiritualView ?? '',
            routineSuggestion: fallback.routineSuggestion ?? '',
            actions: fallback.actions ?? [],
        }
    }
}

/**
 * @typedef {object} FormattedResponse
 * @property {string}   summary
 * @property {string}   rootCause
 * @property {string}   practicalStep
 * @property {string}   psychologicalView
 * @property {string}   spiritualView
 * @property {string}   routineSuggestion
 * @property {string[]} actions
 */

// Safety: strip any content that looks like a medical claim or diagnosis
const BLOCKED_PATTERNS = [
    /you (have|suffer from|are diagnosed with|have been diagnosed)/i,
    /(depression|anxiety disorder|bipolar|schizophrenia|ADHD|OCD|PTSD) diagnosis/i,
    /take (this |these )?(medication|drug|pill|supplement)/i,
    /I (recommend|suggest) (seeing )?(a )?(psychiatrist|doctor|therapist)/i,
]

function sanitise(text = '') {
    if (typeof text !== 'string') return ''
    for (const pattern of BLOCKED_PATTERNS) {
        if (pattern.test(text)) {
            return text.replace(pattern, '[content removed — see a licensed professional for this]')
        }
    }
    return text.trim()
}
