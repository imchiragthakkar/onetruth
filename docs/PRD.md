# Product Requirements Document (PRD)
## Guru Sahayak v1.0

**Last Updated:** 2026-02-19  
**Status:** Draft  
**Owner:** Product Team

---

## 1. Problem Statement

Young people and adults in India lack access to affordable, stigma-free, culturally-informed guidance for everyday life challenges — career confusion, relationship stress, academic pressure, emotional overwhelm, and existential questions. Existing apps are either too clinical (therapy apps), too generic (Western self-help), or not available in local languages.

**Guru Sahayak fills this gap**: a wise, empathetic AI mentor that feels like a trusted elder — available 24/7, in multiple Indian languages, with zero judgment.

---

## 2. Vision

> *"Everyone deserves a wise guide they can trust."*

A personalised AI mentor that meets users where they are — age-appropriate, culturally resonant, and always safe.

---

## 3. User Personas

### 🎓 Persona 1: "The Anxious Student" — Aarav, 16
- **Context:** Class 11, preparing for JEE; overwhelmed by parental expectations
- **Needs:** Stress relief, study tips, career clarity, someone to vent to
- **Key Fear:** Disappointing family, not knowing what career suits him
- **Language:** Hindi preferred

### 🧑‍💼 Persona 2: "The Confused Young Professional" — Priya, 26
- **Context:** 2 years into a job she doesn't love; considering switching to entrepreneurship
- **Needs:** Career guidance, confidence-building, relationship advice
- **Key Fear:** Making the wrong choice, wasting potential
- **Language:** English

### 👨‍👩‍👧 Persona 3: "The Stressed Parent" — Suresh, 42
- **Context:** Middle management job, teenage kids, aging parents
- **Needs:** Work-life balance, communication tips with kids, managing stress
- **Key Fear:** Not being present enough for family
- **Language:** English + Tamil mix

### 👴 Persona 4: "The Reflective Elder" — Kamala, 58
- **Context:** Recently retired, children settled abroad, feeling purposeless
- **Needs:** Meaning, daily routine, managing health anxiety, connection
- **Key Fear:** Being a burden, losing relevance
- **Language:** Kannada/English

---

## 4. Core Problems We Solve

| # | Problem | Current Solutions | Gap |
|---|---------|-------------------|-----|
| 1 | Career confusion | Generic career tests | No personalised, conversational guidance |
| 2 | Emotional overwhelm | Therapy (expensive), friends | Stigma, cost, unavailability |
| 3 | Relationship stress | Social media advice | Culturally inappropriate, unsafe |
| 4 | Life direction at transitions | Counsellors | Too few, too expensive |
| 5 | Existential questions | Books, religion | Not personalised |

---

## 5. MVP Scope (Part 1–3)

### ✅ In Scope
- AI chat-based guidance (text)
- User age/life-stage personalisation
- 5 guidance domains: Career, Emotional Well-being, Relationships, Life Purpose, Crisis Support
- Crisis escalation (self-harm → hotlines → block session)
- Hindi + English support (language toggle)
- Firebase Auth (email/Google)
- Session history (last 30 days)
- Wisdom framing engine (AI reflections, not direct advice)

### ❌ Out of Scope (v1.0)
- Voice/audio journaling (v2)
- Video sessions with human mentors
- Tamil, Kannada (v2 — post-MVP)
- Group sessions or community features
- Gamification / points system
- Integrations with external HR/health systems

---

## 6. Success Metrics

| Metric | Target (3 months post-launch) |
|--------|-------------------------------|
| Monthly Active Users | 10,000 |
| Session completion rate | > 70% |
| 7-day retention | > 40% |
| Crisis escalation false-positive rate | < 5% |
| Net Promoter Score | > 45 |
| CSAT on guidance quality | > 4.2 / 5 |
| Zero paywalled crisis events | 100% compliance |

---

## 7. Assumptions & Risks

| Assumption | Risk |
|------------|------|
| Users trust AI for guidance | Low trust → low engagement; mitigate with transparent AI disclosure |
| Gemini API stays affordable at scale | Cost spike; mitigate with token budgets and caching |
| Firebase scales to 10k MAU | Likely fine; monitor Firestore read quotas |
| Users speak English or Hindi | Language gap; v2 must address regional languages |

---

## 8. Reviewed By

- [ ] Product Lead
- [ ] AI Safety Lead
- [ ] UX Lead
- [ ] Engineering Lead
