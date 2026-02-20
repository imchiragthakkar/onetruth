import { readFileSync } from 'fs'
import { fileURLToPath } from 'url'
import { dirname, join } from 'path'
import { getRules } from '../rules/ageRules.js'

const __dir = dirname(fileURLToPath(import.meta.url))

// Load prompt template once at startup
const PROMPT_TEMPLATE = readFileSync(join(__dir, 'system_prompt.v1.txt'), 'utf-8')

const CATEGORY_LABELS = {
    career: 'Career & Work challenges',
    emotional: 'Emotional well-being and feelings',
    relationships: 'Relationship dynamics',
    purpose: 'Life purpose and meaning',
}

/**
 * Build the injected system prompt for a given user context.
 *
 * @param {object} opts
 * @param {'teen'|'young_adult'|'adult'|'elder'} opts.ageBand
 * @param {1|2|3}  [opts.toneLevel]       - User's manual tone override
 * @param {string} [opts.category]        - 'career' | 'emotional' | 'relationships' | 'purpose'
 * @param {boolean}[opts.memoryEnabled]
 * @returns {string}
 */
export function getSystemPrompt({ ageBand = 'adult', toneLevel = null, category = 'emotional', memoryEnabled = true } = {}) {
    const rules = getRules(ageBand, toneLevel)

    const analogiesInstruction = rules.useAnalogies
        ? 'Use relatable real-world analogies to explain abstract ideas.'
        : 'Prefer direct, clear explanations without analogies unless the user seems confused.'

    const spiritualOptional = rules.includeSpiritual
        ? 'Include a Vedantic or mindfulness lens where it naturally fits.'
        : 'Omit the Spiritual View lens for this user — keep responses grounded and practical.'

    return PROMPT_TEMPLATE
        .replace('{{TONE_DESCRIPTOR}}', rules.toneDescriptor)
        .replace('{{MAX_SENTENCE_WORDS}}', String(rules.maxSentenceWords))
        .replace('{{VOCABULARY}}', rules.vocabulary)
        .replace('{{PLANNING_HORIZON}}', rules.planningHorizon)
        .replace('{{ANALOGIES_INSTRUCTION}}', analogiesInstruction)
        .replace('{{SPIRITUAL_OPTIONAL}}', spiritualOptional)
        .replace('{{CATEGORY}}', CATEGORY_LABELS[category] || category)
}
