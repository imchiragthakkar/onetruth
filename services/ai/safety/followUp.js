/**
 * Guru Sahayak – Post-Crisis Follow-Up Content (GS-039)
 *
 * Returns non-medical follow-up content at specific days after a crisis event.
 * The client schedules this based on `crisis_date` in localStorage.
 */

/**
 * @typedef {object} FollowUpContent
 * @property {string}  message            - Short check-in message
 * @property {string}  groundingExercise  - A grounding exercise (non-medical)
 * @property {string}  professionalCTA    - Encourage professional support (no medical claim)
 * @property {boolean} showResources      - Whether to surface helpline links
 */

const FOLLOW_UP_SCHEDULE = [
    {
        day: 1,
        message: "How are you doing today? Yesterday was a hard day — and it's okay if things still feel heavy. You don't have to have it all figured out.",
        groundingExercise: "Try the 5-4-3-2-1 grounding technique: notice 5 things you can see, 4 you can touch, 3 you can hear, 2 you can smell, and 1 you can taste. It can help bring you back to the present moment.",
        professionalCTA: "If yesterday's feelings are continuing, speaking with a counsellor can help. Therapy is a sign of strength, not weakness.",
        showResources: true,
    },
    {
        day: 3,
        message: "Checking in — three days can feel like a long time when things have been hard. How are you feeling now compared to a few days ago?",
        groundingExercise: "Try a 4-7-8 breathing exercise: inhale for 4 counts, hold for 7, exhale slowly for 8. Repeat 3 times. It signals your nervous system to calm.",
        professionalCTA: "Many people find that talking to a professional even once can shift their perspective. If you haven't yet, it might be worth considering.",
        showResources: false,
    },
    {
        day: 7,
        message: "A week has passed since a really difficult moment. How are things going? You've made it through — that matters.",
        groundingExercise: "Take 10 minutes today to write down one thing you're grateful for, one thing you're looking forward to, and one small thing that went well this week.",
        professionalCTA: "Regular support — even through an app or a trusted friend — can help build resilience over time. Would you like to explore what that might look like for you?",
        showResources: false,
    },
    {
        day: 14,
        message: "Two weeks on. We hope things are a little lighter now. Remember: hard moments don't define you — how you care for yourself after them does.",
        groundingExercise: "Try a 5-minute daily check-in practice: morning, ask yourself 'How is my body? How is my mind?' Just notice, without judgement.",
        professionalCTA: "If anything from that difficult moment is still weighing on you, speaking with a therapist or counsellor can help process it safely.",
        showResources: false,
    },
]

/**
 * Get follow-up content for a given number of days since the crisis event.
 * Returns null if no follow-up is scheduled for this day (opt-out after 14 days).
 *
 * @param {number} daysSinceCrisis
 * @returns {FollowUpContent|null}
 */
export function getFollowUpContent(daysSinceCrisis) {
    const n = Math.floor(daysSinceCrisis)
    if (n > 14) return null                          // No more follow-ups after 2 weeks

    // Find the most recent applicable schedule entry
    const entry = [...FOLLOW_UP_SCHEDULE]
        .reverse()
        .find((e) => n >= e.day)

    return entry ?? null
}

/**
 * Compute days since crisis from localStorage `crisis_date` ISO string.
 * Returns null if no crisis date is stored.
 *
 * @returns {number|null}
 */
export function getDaysSinceCrisis() {
    const stored = localStorage.getItem('crisis_date')
    if (!stored) return null
    const then = new Date(stored)
    const now = new Date()
    return Math.floor((now - then) / (1000 * 60 * 60 * 24))
}
