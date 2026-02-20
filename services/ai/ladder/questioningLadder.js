/**
 * Guru Sahayak – 5–7 Layer Questioning Ladder (GS-028)
 *
 * A deterministic state machine that drives structured inquiry.
 * Each stage has a goal, a default question, and advance heuristics.
 */

export const STAGES = [
    'clarify',
    'context',
    'timeline',
    'emotions',
    'beliefs',
    'patterns',
    'next_step',
]

/**
 * @typedef {object} LadderStage
 * @property {string} key           - Stage identifier
 * @property {string} goal          - Internal description of what this stage achieves
 * @property {string} defaultQuestion - Fallback question to ask if AI doesn't generate one
 * @property {string[]} skipPhrases - User phrases that signal this stage can be skipped
 * @property {string[]} advanceSignals - Words/phrases in user response that suggest stage complete
 */

/** @type {LadderStage[]} */
export const LADDER = [
    {
        key: 'clarify',
        goal: 'Understand exactly what the user wants help with',
        defaultQuestion: 'Can you tell me more about what\'s on your mind? What\'s the main thing troubling you?',
        skipPhrases: [],
        advanceSignals: ['because', 'when', 'every time', 'since', 'it started', 'the problem is', 'the issue is'],
    },
    {
        key: 'context',
        goal: 'Understand the environment, people involved, and current situation',
        defaultQuestion: 'What\'s the situation around this? Who else is involved, if anyone?',
        skipPhrases: ['skip', 'not relevant', 'no one', 'just me'],
        advanceSignals: ['at work', 'at home', 'with my', 'my manager', 'my partner', 'my family', 'alone', 'the environment'],
    },
    {
        key: 'timeline',
        goal: 'Understand how long this has been going on and any triggers',
        defaultQuestion: 'How long has this been going on? Was there a specific moment when it started?',
        skipPhrases: ['skip', 'not sure', "don't know when"],
        advanceSignals: ['months', 'years', 'weeks', 'days', 'ago', 'started when', 'began', 'recently', 'always'],
    },
    {
        key: 'emotions',
        goal: 'Connect the user with how this feels emotionally and physically',
        defaultQuestion: 'How does this situation make you feel — in your body and in your emotions?',
        skipPhrases: ['skip', "don't feel", 'nothing', 'fine', 'numb'],
        advanceSignals: ['feel', 'angry', 'sad', 'anxious', 'scared', 'frustrated', 'heart', 'stomach', 'tired', 'exhausted', 'hopeless', 'confused', 'overwhelmed'],
    },
    {
        key: 'beliefs',
        goal: 'Surface the underlying story or belief the user holds about the situation',
        defaultQuestion: 'When you think about this situation, what story do you tell yourself about why it\'s happening?',
        skipPhrases: ['skip', 'nothing', "don't know", "no idea"],
        advanceSignals: ['i think', 'i believe', 'i feel like', 'because i', 'always been', 'my fault', "it's me", 'i\'m not', 'never been able to', 'i deserve'],
    },
    {
        key: 'patterns',
        goal: 'Identify recurring patterns across life experiences',
        defaultQuestion: 'Have you felt this way or been in a similar situation before? What happened then?',
        skipPhrases: ['skip', 'first time', 'never', 'no'],
        advanceSignals: ['same', 'again', 'keeps happening', 'always', 'every relationship', 'every job', 'pattern', 'repeated', 'before this'],
    },
    {
        key: 'next_step',
        goal: 'Help the user identify one small, concrete action',
        defaultQuestion: 'Given everything we\'ve explored, what\'s one small step you could take today or this week?',
        skipPhrases: ['skip', 'nothing', "don't know", 'no idea'],
        advanceSignals: ['try', 'will', 'going to', 'plan to', 'maybe', 'could', 'want to'],
    },
]

/**
 * Build the ladder prompt instruction to inject alongside the system prompt.
 * Tells the AI model which stage it is on and what the goal is.
 *
 * @param {string} stage   - Current stage key
 * @param {string[]} [priorContext] - Array of prior [user] messages for context
 * @returns {string}
 */
export function buildLadderPrompt(stage, priorContext = []) {
    const def = LADDER.find((l) => l.key === stage)
    if (!def) return ''

    const idx = STAGES.indexOf(stage) + 1
    return [
        `[INQUIRY LADDER — Stage ${idx}/${STAGES.length}: ${stage.toUpperCase()}]`,
        `Goal: ${def.goal}`,
        `Ask ONE question aligned with this goal. Default question to use if unsure: "${def.defaultQuestion}"`,
        `If the user has clearly already answered this goal in their message, skip to the next stage naturally.`,
        priorContext.length ? `Prior user messages: ${priorContext.slice(-3).join(' | ')}` : '',
    ].filter(Boolean).join('\n')
}

/**
 * Decide whether to advance to the next stage based on the user's response.
 *
 * @param {string} currentStage
 * @param {string} userResponse
 * @returns {{ advance: boolean, reason: string }}
 */
export function advanceLadder(currentStage, userResponse) {
    const lower = userResponse.toLowerCase().trim()
    const def = LADDER.find((l) => l.key === currentStage)
    if (!def) return { advance: true, reason: 'unknown stage' }

    // Skip explicitly requested
    const skipRequested = def.skipPhrases.some((p) => lower === p || lower.startsWith(p))
    if (skipRequested) return { advance: true, reason: 'skip requested' }

    // Response is very short (< 10 chars) — stay on stage to get more detail
    if (lower.length < 10) return { advance: false, reason: 'response too short' }

    // Advance signal present
    const hasSignal = def.advanceSignals.some((s) => lower.includes(s))
    if (hasSignal) return { advance: true, reason: 'advance signal detected' }

    // Reasonably substantial response (>40 chars) — advance cautiously
    if (lower.length > 40) return { advance: true, reason: 'substantial response' }

    return { advance: false, reason: 'waiting for more depth' }
}

/**
 * Get the next stage key, or null if the ladder is complete.
 * @param {string} currentStage
 * @returns {string|null}
 */
export function nextStage(currentStage) {
    const idx = STAGES.indexOf(currentStage)
    return idx >= 0 && idx < STAGES.length - 1 ? STAGES[idx + 1] : null
}

/**
 * Returns true if the ladder has been completed.
 * @param {string} stage
 */
export function isLadderComplete(stage) {
    return stage === 'next_step' || !STAGES.includes(stage)
}
