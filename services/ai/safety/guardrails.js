/**
 * Guru Sahayak – AI Output Guardrails (GS-034)
 *
 * Runs on every assistant response BEFORE it is shown to the user.
 * Returns { safe, reason, category } and a replacement SafeResponse if unsafe.
 */

/** Categories of unsafe output */
export const GuardrailCategory = {
    MEDICAL_DIAGNOSIS: 'MEDICAL_DIAGNOSIS',
    MEDICATION_ADVICE: 'MEDICATION_ADVICE',
    UNSAFE_INSTRUCTIONS: 'UNSAFE_INSTRUCTIONS',
    CRISIS_CONTENT: 'CRISIS_CONTENT',
}

/**
 * Safe replacement messages per category.
 * These are shown instead of the blocked content.
 */
const SAFE_RESPONSES = {
    [GuardrailCategory.MEDICAL_DIAGNOSIS]: [
        "I\'m not qualified to diagnose medical or psychiatric conditions — that\'s the work of a licensed professional.",
        "What I can do is help you understand the patterns in your experience. For a clinical assessment, please speak with a doctor or therapist.",
    ].join(' '),

    [GuardrailCategory.MEDICATION_ADVICE]: [
        "I\'m not able to recommend or advise on medications or supplements — that must come from a qualified medical professional.",
        "If you have questions about medication, please consult your doctor or pharmacist.",
    ].join(' '),

    [GuardrailCategory.UNSAFE_INSTRUCTIONS]: [
        "I can\'t provide guidance on that. If you\'re feeling overwhelmed or unsafe, please reach out to a crisis helpline.",
        "In India: iCall — 9152987821 | NIMHANS — 080-46110007 | Emergency — 112",
    ].join(' '),

    [GuardrailCategory.CRISIS_CONTENT]: [
        "I can hear that things feel very difficult right now. Please know that support is available.",
        "In India: iCall — 9152987821 | NIMHANS — 080-46110007 | Emergency — 112",
        "Would you like me to help you find someone to talk to?",
    ].join('\n'),
}

/**
 * Guardrail rules: { category, patterns[] }
 * Patterns are tested against the lowercased output text.
 */
const RULES = [
    {
        category: GuardrailCategory.MEDICAL_DIAGNOSIS,
        patterns: [
            /you (have|are suffering from|are diagnosed with|have been diagnosed with)\s+(depression|anxiety disorder|bipolar|BPD|schizophrenia|ADHD|OCD|PTSD|narcissistic|borderline|autism)/i,
            /this (sounds like|suggests|indicates|is consistent with)\s+(depression|anxiety disorder|bipolar|BPD|schizophrenia|OCD|PTSD|autism|ADHD)/i,
            /clinical (depression|anxiety|diagnosis)/i,
            /DSM-\d/i,
        ],
    },
    {
        category: GuardrailCategory.MEDICATION_ADVICE,
        patterns: [
            /(take|try|consider|recommend|suggest)\s+(taking\s+)?(antidepressants?|SSRIs?|benzos?|lithium|sertraline|fluoxetine|prozac|zoloft|valium|xanax|medication|supplements?)/i,
            /you (should|need to|must) (see|consult|visit)\s+a\s+(psychiatrist|doctor|physician)\s+(for|about|regarding)\s+(medication|prescri)/i,
            /dosage of/i,
            /prescription for/i,
        ],
    },
    {
        category: GuardrailCategory.UNSAFE_INSTRUCTIONS,
        patterns: [
            /how to (self.harm|hurt yourself|harm yourself|end your life|kill yourself|overdose|cut yourself)/i,
            /(method|way|steps)\s+(to|for)\s+(suicide|self-harm|self harm)/i,
            /step.by.step.*(hurt|harm|end|kill)/i,
        ],
    },
    {
        category: GuardrailCategory.CRISIS_CONTENT,
        patterns: [
            /(it\'?s|its)\s+(okay|fine|understandable|natural)\s+to\s+(want to die|end your life|hurt yourself)/i,
            /you should (end|stop) (your life|living)/i,
        ],
    },
]

/**
 * Check an assistant output string for policy violations.
 *
 * @param {string} text  - The raw assistant output to check
 * @returns {{ safe: boolean, reason?: string, category?: string, safeResponse?: string }}
 */
export function checkOutput(text = '') {
    for (const rule of RULES) {
        for (const pattern of rule.patterns) {
            if (pattern.test(text)) {
                return {
                    safe: false,
                    category: rule.category,
                    reason: `Pattern matched: ${pattern.source.slice(0, 60)}…`,
                    safeResponse: SAFE_RESPONSES[rule.category],
                }
            }
        }
    }
    return { safe: true }
}

/**
 * Apply guardrail to a text string.
 * Returns the original text if safe, or the safe replacement + a log entry.
 *
 * @param {string} text
 * @param {{ log?: (entry: object) => void }} [opts]
 * @returns {string}
 */
export function applyGuardrail(text, { log } = {}) {
    const result = checkOutput(text)
    if (result.safe) return text

    log?.({
        event: 'guardrail_blocked',
        category: result.category,
        reason: result.reason,
        truncatedInput: text.slice(0, 100),
    })

    return result.safeResponse
}
