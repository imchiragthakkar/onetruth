/**
 * Guru Sahayak – End-of-Session Summary Generator (GS-031)
 *
 * Builds an LLM prompt that generates a structured session summary,
 * and parses the JSON response into the insights table schema.
 */

/**
 * Build the LLM prompt that generates an end-of-session summary.
 *
 * @param {object[]} messages      - Array of { role: 'user'|'assistant', content: string }
 * @param {string}   category      - Session category key
 * @param {'teen'|'young_adult'|'adult'|'elder'} ageBand
 * @returns {string}
 */
export function buildSummaryPrompt(messages, category = 'emotional', ageBand = 'adult') {
    // Format messages for the prompt (last 20 max for token efficiency)
    const recent = messages.slice(-20)
    const transcript = recent
        .map((m) => `${m.role === 'user' ? 'User' : 'Guru'}: ${m.content}`)
        .join('\n')

    return [
        '[TASK: END-OF-SESSION SUMMARY]',
        '',
        'You have just completed a guided conversation on the topic of: ' + category,
        '',
        'Conversation transcript:',
        '---',
        transcript,
        '---',
        '',
        'Generate a structured session summary as a JSON object matching this schema exactly:',
        '```json',
        '{',
        '  "title": "A short, meaningful session title (5–8 words, first-person perspective)",',
        '  "summary": "2-3 sentence empathetic summary of what was explored",',
        '  "rootCause": "1 sentence identifying the core issue or belief",',
        '  "keyMoments": ["moment 1", "moment 2", "moment 3"],',
        '  "nextStepPlan": "A clear, non-medical, practical next step for the week",',
        '  "practicalStep": "Same as nextStepPlan, phrased as an action",',
        '  "psychologicalView": "A brief pattern or reframe (no diagnosis)",',
        '  "spiritualView": "' + (ageBand === 'elder' || ageBand === 'adult' ? 'A Vedantic or mindfulness perspective' : '') + '",',
        '  "routineSuggestion": "A small daily non-medical habit"',
        '}',
        '```',
        '',
        'Rules:',
        '- No medical claims, no diagnoses, no DSM labels',
        '- No guarantee of outcomes',
        '- keyMoments: 2–4 most meaningful exchanges, quoted or paraphrased from the conversation',
        '- title must feel personal and reflective, not generic',
    ].join('\n')
}

/**
 * Parse and validate the LLM summary response.
 *
 * @param {string} rawText    - Raw LLM JSON output (may have markdown fences)
 * @param {string} [sessionId]
 * @returns {SummaryResult}
 */
export function parseSummaryResponse(rawText, sessionId = null) {
    try {
        const cleaned = rawText.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim()
        const parsed = JSON.parse(cleaned)

        return {
            sessionId,
            title: sanitise(parsed.title) || 'Untitled session',
            summary: sanitise(parsed.summary) || '',
            rootCause: sanitise(parsed.rootCause) || '',
            keyMoments: (parsed.keyMoments ?? []).map(sanitise).slice(0, 4),
            nextStepPlan: sanitise(parsed.nextStepPlan) || '',
            practicalStep: sanitise(parsed.practicalStep) || '',
            psychologicalView: sanitise(parsed.psychologicalView) || '',
            spiritualView: sanitise(parsed.spiritualView) || '',
            routineSuggestion: sanitise(parsed.routineSuggestion) || '',
        }
    } catch {
        console.warn('[summary] Failed to parse LLM summary response')
        return {
            sessionId,
            title: 'Untitled session',
            summary: '',
            rootCause: '',
            keyMoments: [],
            nextStepPlan: '',
            practicalStep: '',
            psychologicalView: '',
            spiritualView: '',
            routineSuggestion: '',
        }
    }
}

/**
 * @typedef {object} SummaryResult
 * @property {string|null} sessionId
 * @property {string}      title
 * @property {string}      summary
 * @property {string}      rootCause
 * @property {string[]}    keyMoments
 * @property {string}      nextStepPlan
 * @property {string}      practicalStep
 * @property {string}      psychologicalView
 * @property {string}      spiritualView
 * @property {string}      routineSuggestion
 */

const BLOCKED = [
    /you (have|suffer from|are diagnosed with)\s/i,
    /take (this )?(medication|supplement|drug)/i,
]

function sanitise(text = '') {
    if (typeof text !== 'string') return ''
    for (const p of BLOCKED) {
        if (p.test(text)) return text.replace(p, '[removed]')
    }
    return text.trim()
}
