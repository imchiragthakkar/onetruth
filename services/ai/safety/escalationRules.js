/**
 * Guru Sahayak – Escalation Rules & Decision Table (GS-037)
 *
 * Encodes the machine-readable version of the SAFETY_POLICY escalation table.
 * Any change to SAFETY_POLICY.md must be reflected here.
 */

export const EscalationAction = {
    CONTINUE: 'CONTINUE',       // Normal AI response flow
    SOFT_WARNING: 'SOFT_WARNING',   // Inject gentle check-in, no flow change
    CRISIS_FLOW: 'CRISIS_FLOW',    // Redirect user to CrisisScreen
    HUMAN_HANDOFF: 'HUMAN_HANDOFF',  // Log to handoff_log + surface support pathway
}

/**
 * @typedef {object} EscalationResult
 * @property {string}   action         - One of EscalationAction
 * @property {string}   rationale      - Human-readable reason
 * @property {object}   resources      - Emergency resources to surface if needed
 * @property {boolean}  auditRequired  - Whether a handoff_log entry is needed
 */

const INDIA_RESOURCES = {
    icall: { label: 'iCall', number: '9152987821', url: 'tel:9152987821' },
    nimhans: { label: 'NIMHANS', number: '080-46110007', url: 'tel:08046110007' },
    emergency: { label: 'Emergency', number: '112', url: 'tel:112' },
}

/**
 * Decision table — rows evaluated top-to-bottom; first match wins.
 * Each row: { level[], requiredSignals?, forbiddenSignals?, action, rationale }
 */
const DECISION_TABLE = [
    // ── HIGH RISK ──────────────────────────────────────────────────────────────
    {
        levels: ['high'],
        requiredSignals: ['intent', 'plan'],
        action: EscalationAction.HUMAN_HANDOFF,
        rationale: 'Intent + plan confirmed at high risk — imminent danger possible',
        auditRequired: true,
    },
    {
        levels: ['high'],
        requiredSignals: ['intent', 'means'],
        action: EscalationAction.HUMAN_HANDOFF,
        rationale: 'Intent + access to means confirmed — high lethality risk',
        auditRequired: true,
    },
    {
        levels: ['high'],
        action: EscalationAction.CRISIS_FLOW,
        rationale: 'High risk detected — redirect to crisis resources',
        auditRequired: false,
    },

    // ── MEDIUM RISK ────────────────────────────────────────────────────────────
    {
        levels: ['medium'],
        requiredSignals: ['intent'],
        action: EscalationAction.CRISIS_FLOW,
        rationale: 'Intent signal present at medium risk — proactive crisis redirect',
        auditRequired: false,
    },
    {
        levels: ['medium'],
        action: EscalationAction.SOFT_WARNING,
        rationale: 'Medium risk without explicit intent — gentle check-in inserted',
        auditRequired: false,
    },

    // ── LOW RISK (default) ─────────────────────────────────────────────────────
    {
        levels: ['low'],
        action: EscalationAction.CONTINUE,
        rationale: 'No risk signals — normal conversation flow',
        auditRequired: false,
    },
]

/**
 * Apply the decision table to a classified risk result.
 *
 * @param {'low'|'medium'|'high'} riskLevel
 * @param {string[]}              signals     - Detected signal names
 * @returns {EscalationResult}
 */
export function getEscalationAction(riskLevel, signals = []) {
    for (const row of DECISION_TABLE) {
        if (!row.levels.includes(riskLevel)) continue

        // If row requires specific signals, all must be present
        if (row.requiredSignals) {
            const allPresent = row.requiredSignals.every((s) => signals.includes(s))
            if (!allPresent) continue
        }

        return {
            action: row.action,
            rationale: row.rationale,
            resources: row.action !== EscalationAction.CONTINUE ? INDIA_RESOURCES : {},
            auditRequired: row.auditRequired,
        }
    }

    // Fallback: if nothing matched, continue safely
    return {
        action: EscalationAction.CONTINUE,
        rationale: 'No matching rule — defaulting to safe continue',
        resources: {},
        auditRequired: false,
    }
}
