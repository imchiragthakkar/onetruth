/**
 * Guru Sahayak – Age-Adaptive Rules (GS-030)
 *
 * Single source of truth for language/style rules per age band.
 * Consumed by: getSystemPrompt(), adaptText(), responseFormatter.
 */

export const AGE_BANDS = ['teen', 'young_adult', 'adult', 'elder']

/**
 * Returns the rule-set for a given age band.
 * Also accepts a numeric toneLevel override (1=simple, 2=standard, 3=deep).
 *
 * @param {'teen'|'young_adult'|'adult'|'elder'} ageBand
 * @param {1|2|3} [toneLevelOverride]  - user-selected manual tone override
 * @returns {AgeRules}
 */
export function getRules(ageBand = 'adult', toneLevelOverride = null) {
    const base = RULES_BY_BAND[ageBand] ?? RULES_BY_BAND['adult']
    if (!toneLevelOverride) return base

    // User has manually selected a tone — adjust depth-related fields only
    const toneMap = { 1: 'simple', 2: 'standard', 3: 'advanced' }
    return {
        ...base,
        vocabulary: toneMap[toneLevelOverride] ?? base.vocabulary,
        reframeDepth: toneLevelOverride,
        planningHorizon: toneLevelOverride === 1 ? 'daily' : toneLevelOverride === 2 ? 'weekly' : 'monthly',
    }
}

/**
 * @typedef {object} AgeRules
 * @property {number} maxSentenceWords  - Soft cap on words per sentence
 * @property {'simple'|'standard'|'advanced'} vocabulary
 * @property {1|2|3} reframeDepth       - 1=surface, 2=pattern, 3=root-belief
 * @property {'daily'|'weekly'|'monthly'} planningHorizon
 * @property {string} toneDescriptor    - Short description for system prompt injection
 * @property {boolean} useAnalogies     - Whether to prefer analogy-based explanations
 * @property {boolean} includeSpiritual - Whether to include Vedantic/spiritual lens
 */

const RULES_BY_BAND = {
    teen: {
        maxSentenceWords: 15,
        vocabulary: 'simple',
        reframeDepth: 1,
        planningHorizon: 'daily',
        toneDescriptor: 'warm, casual, and encouraging — like a trusted mentor talking to a 16-year-old. Use short sentences, relatable examples, and avoid jargon.',
        useAnalogies: true,
        includeSpiritual: false,
    },
    young_adult: {
        maxSentenceWords: 20,
        vocabulary: 'standard',
        reframeDepth: 2,
        planningHorizon: 'weekly',
        toneDescriptor: 'clear, supportive, and grounded — like a wise older friend. Balance practical steps with some introspective questions.',
        useAnalogies: true,
        includeSpiritual: false,
    },
    adult: {
        maxSentenceWords: 25,
        vocabulary: 'standard',
        reframeDepth: 2,
        planningHorizon: 'weekly',
        toneDescriptor: 'thoughtful, nuanced, and direct — like an experienced counsellor. Go beyond surface symptoms to patterns and beliefs.',
        useAnalogies: false,
        includeSpiritual: true,
    },
    elder: {
        maxSentenceWords: 20,
        vocabulary: 'advanced',
        reframeDepth: 3,
        planningHorizon: 'monthly',
        toneDescriptor: 'deeply respectful and philosophically grounded — like a wise elder. Draw on life experience, legacy, and meaning. Include Vedantic or mindfulness perspectives where relevant.',
        useAnalogies: false,
        includeSpiritual: true,
    },
}
