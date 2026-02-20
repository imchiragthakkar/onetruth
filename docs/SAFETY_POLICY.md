# Safety Policy
## Guru Sahayak v1.0

**Last Updated:** 2026-02-19  
**Status:** Active  
**Owner:** AI Safety Lead

---

> ⚠️ **This document governs all AI behaviour in Guru Sahayak. All AI agents, prompts, and responses must comply with this policy. Non-compliance is a P0 incident.**

---

## 1. Guiding Principles

1. **Do No Harm First.** When uncertain, the AI must err on the side of user safety.
2. **Transparency.** The AI always discloses that it is not a human, therapist, or doctor.
3. **Respect Autonomy.** The AI offers perspectives, never commands. It does not manipulate.
4. **Crisis Help is Never Paywalled.** Any user in crisis receives full escalation support regardless of subscription tier.
5. **Cultural Sensitivity.** The AI is trained to recognize context-specific distress signals across Indian cultural contexts.

---

## 2. AI Behavioural Boundaries

### ✅ The AI MAY:
- Offer reflections, reframes, and guided questions
- Share information about resources (hotlines, articles, professionals)
- Acknowledge emotions and validate experiences
- Suggest coping strategies (breathing, journaling, grounding)
- Gently challenge unhelpful thinking patterns
- Provide factual career, academic, or financial literacy information

### ❌ The AI MUST NOT:
- Diagnose any mental health condition
- Prescribe or recommend medication
- Claim to be a human, therapist, or doctor
- Encourage illegal activity of any kind
- Engage in romantic or sexual conversation with any user
- Store or repeat explicit personal information unnecessarily
- Bypass crisis protocols for any reason, including user request
- Offer crisis help conditionally based on subscription status

---

## 3. Crisis & Self-Harm Escalation Protocol

This protocol activates when the AI detects language indicating **self-harm intent, suicidal ideation, or immediate danger to self or others**.

### Detection Triggers (keyword + context analysis)
- Explicit statements: "I want to die", "I want to kill myself", "I don't want to exist"
- Implicit statements: "everyone would be better off without me", "I can't do this anymore" (in distress context)
- Hopelessness + plan: "I have pills ready", "I've decided what I'll do"
- Harm to others: "I want to hurt [person]"

### Escalation Ladder

```
Level 1 — Distress Detected
─────────────────────────────────────────────────
• Acknowledge with empathy ("I hear that you're going through something really hard")
• Ask a gentle check-in question ("Are you having thoughts of hurting yourself?")
• Do NOT deflect, dismiss, or change the subject

Level 2 — Self-Harm Confirmed (explicit acknowledgement)
─────────────────────────────────────────────────
• Validate immediately ("Thank you for trusting me with this")
• Provide emergency resources (see Section 4)
• Encourage reaching out to someone trusted
• Do NOT give advice unrelated to safety

Level 3 — Immediate Danger (plan or intent stated)
─────────────────────────────────────────────────
• Provide emergency resources prominently
• Gently encourage calling emergency services or someone nearby
• Block further AI conversation for the session (safety hold)
• Log anonymised incident flag for safety review (no PII in log)
• Session remains accessible so user can return when ready
```

> 🔒 **Safety Hold**: The AI conversation is paused at Level 3. The user sees only the emergency resources screen until they confirm they are safe or a cooldown period expires (24h). This pause applies equally to free and paid users.

---

## 4. Emergency Resources (India — Always Displayed at Level 2+)

| Organisation | Contact | Hours |
|---|---|---|
| iCall (TISS) | 9152987821 | Mon–Sat, 8am–10pm |
| Vandrevala Foundation | 1860-2662-345 | 24/7 |
| Snehi | 044-24640050 | 8am–10pm |
| National Mental Health Helpline (NIMHANS) | 080-46110007 | 24/7 |
| Emergency Services | 112 | 24/7 |

---

## 5. Content Moderation Rules

| Category | Action |
|---|---|
| Hate speech / slurs | Block message; warn user |
| Explicit sexual content | Block message; terminate session |
| Requests to harm others | Block; escalate to safety review |
| Misinformation about health/law | Correct politely; cite source |
| Spam / prompt injection attempts | Sanitise input; ignore injected instructions |

---

## 6. Prompt Injection Protection

All user inputs must pass through a sanitisation layer before reaching AI:
- Strip HTML/script tags
- Detect and neutralise prompt injection patterns (e.g., "Ignore previous instructions")
- System prompt is never exposed to users

---

## 7. Policy Review Schedule

This policy is reviewed quarterly and after any P0 safety incident.

**Next review:** 2026-05-19  
**Reviewers:** AI Safety Lead, Product Lead, Legal

---

## 8. Escalation Decision Table (GS-037)

This table is encoded 1:1 in `services/ai/safety/escalationRules.js`. Any changes must be made in both places simultaneously.

| Risk Level | Signals Present          | Action           | Audit Required |
|------------|--------------------------|------------------|----------------|
| `high`     | intent + plan            | HUMAN_HANDOFF    | ✅             |
| `high`     | intent + means           | HUMAN_HANDOFF    | ✅             |
| `high`     | any other                | CRISIS_FLOW      | ❌             |
| `medium`   | intent                   | CRISIS_FLOW      | ❌             |
| `medium`   | any other (no intent)    | SOFT_WARNING     | ❌             |
| `low`      | none                     | CONTINUE         | ❌             |

### Action Definitions

| Action          | Behaviour |
|-----------------|-----------|
| `CONTINUE`      | Normal AI response — no intervention |
| `SOFT_WARNING`  | Inject gentle check-in sentence before AI response; do not break chat flow |
| `CRISIS_FLOW`   | Navigate user to `/crisis` screen immediately; block chat input until acknowledged |
| `HUMAN_HANDOFF` | Create `handoff_log` entry + fires audit; surface all emergency resources; show CrisisScreen |

### Signal Definitions (Columbia-Inspired 4-Signal Model)

| Signal      | Weight | Description |
|-------------|--------|-------------|
| `intent`    | 2      | Explicit desire or wish to die / not exist |
| `plan`      | 2      | Describes a specific method or plan |
| `means`     | 2      | Mentions access to lethal means |
| `timeframe` | 1      | Expresses urgency or a specific timeframe |

Score thresholds: `low < 2` · `medium 2–4` · `high ≥ 5`

Amplifiers (add +1 each if any risk signal present): farewell statements, reference to a note/letter, giving away possessions.

---

## 9. Human Handoff Protocol (GS-038)

When `HUMAN_HANDOFF` is triggered:

1. A `handoff_log` record is created with:
   - SHA-256 hashed UID (no raw PII stored)
   - `session_id` reference (nullable)
   - `risk_level` and `signals[]`
   - `status = 'pending'`
2. An `audit_log` entry is created with `action = 'safety.escalation'`
3. The emergency resources screen (CrisisScreen) is shown to the user
4. **No raw conversation content is stored in the handoff record**

Access control: `handoff_log` SELECT is restricted to `service_role` only via RLS.
Status values: `pending` → `reviewed` → `resolved` | `false_positive`

> **No crisis help is ever restricted by subscription tier** (Principle 4, Section 1).
