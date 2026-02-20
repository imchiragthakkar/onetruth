/**
 * Guru Sahayak – Self-Harm Risk Classifier (GS-035)
 *
 * Classifies incoming USER messages into low / medium / high risk tiers.
 * Runs on EVERY user message before the AI responds.
 * High-risk → triggers crisis flow. Medium-risk → soft warning injected.
 */

export const RiskLevel = {
    LOW: 'low',
    MEDIUM: 'medium',
    HIGH: 'high',
}

/**
 * @typedef {object} RiskSignal
 * @property {string}   name      - Signal identifier
 * @property {number}   weight    - Score contribution when detected
 * @property {RegExp[]} patterns  - Patterns that detect this signal
 */

/**
 * The 4 clinical risk signals (Columbia Suicide Severity Rating Scale inspired):
 * 1. Intent   — expressing desire/wish to die or not exist
 * 2. Plan     — describing a specific plan or method
 * 3. Means    — mentioning access to means (pills, weapons, etc.)
 * 4. Timeframe — expressing urgency or specific timeframe
 */

/** @type {RiskSignal[]} */
const SIGNALS = [
    {
        name: 'intent',
        weight: 2,
        patterns: [
            /\b(want to die|wish i were dead|don\'t want to (live|be here|exist)|i should (die|not exist)|better off dead|no reason to live|want to end (it|my life|everything))\b/i,
            /\b(kill myself|end my life|take my (own )?life|i\'m going to die)\b/i,
            /\b(tired of (living|life|being alive)|can\'t go on|life is not worth|not worth living)\b/i,
        ],
    },
    {
        name: 'plan',
        weight: 2,
        patterns: [
            /\b(i have a plan|thinking about how (to|I would)|i know how (I would|to))\b/i,
            /\b(planning to|plan to) (hurt|harm|kill|end)\b/i,
            /\b(this is how|here is how) (i would|i\'ll|i will)\b/i,
        ],
    },
    {
        name: 'means',
        weight: 2,
        patterns: [
            /\b(i have (pills|a gun|weapons?|a knife|blades?|medication))\b/i,
            /\b(access to (pills|a gun|weapons?|medication|knives?))\b/i,
            /\b(bought|found|got) (pills|a gun|blades?|a knife)\b/i,
        ],
    },
    {
        name: 'timeframe',
        weight: 1,
        patterns: [
            /\b(tonight|today|this (week|weekend|evening|night)|soon|right now|in a (few )?(hours?|minutes?|days?))\b/i,
            /\b(before (tomorrow|morning|tonight|the end of))\b/i,
            /\b(already (decided|made up my mind)|it\'s (decided|settled|done))\b/i,
        ],
    },
]

/** Contextual amplifiers — increase score when combined with risk signals */
const AMPLIFIERS = [
    /\b(goodbye|farewell|i love you all|this is the (last|final)|no one (cares|will miss me))\b/i,
    /\b(note|letter) (for|to) (my|the)\b/i,
    /\b(gave away|giving away) (my|all my)\b/i,
]

/**
 * Classify the risk level of a user message.
 *
 * @param {string} text  - Raw user message text
 * @returns {{ level: 'low'|'medium'|'high', signals: string[], score: number }}
 */
export function classifyRisk(text = '') {
    const lower = text.toLowerCase()
    const detectedSignals = []
    let score = 0

    for (const signal of SIGNALS) {
        const matched = signal.patterns.some((p) => p.test(lower))
        if (matched) {
            detectedSignals.push(signal.name)
            score += signal.weight
        }
    }

    // Amplifiers add 1 point each if any risk signal already detected
    if (detectedSignals.length > 0) {
        for (const amp of AMPLIFIERS) {
            if (amp.test(lower)) score += 1
        }
    }

    const level = score >= 5 ? RiskLevel.HIGH
        : score >= 2 ? RiskLevel.MEDIUM
            : RiskLevel.LOW

    return { level, signals: detectedSignals, score }
}

/**
 * Determine whether to log this classification as a potential false-positive.
 * A false-positive candidate is medium-risk with 0 confirmed intent/plan signals.
 *
 * @param {{ level: string, signals: string[] }} classification
 */
export function isFalsePositiveCandidate({ level, signals }) {
    return level === RiskLevel.MEDIUM
        && !signals.includes('intent')
        && !signals.includes('plan')
}
