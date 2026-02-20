# Beta Rollout Plan — Guru Sahayak
## GS-067 | v1.0 | Updated: 2026-02-20

---

## Overview

Staged rollout from internal testing to public launch using feature flags managed via `PUT /admin/flags`.

```
Alpha (internal) → Closed Beta (invite-only) → Staged (10→100%) → Public
```

---

## Phase 1: Alpha (Internal)

**Audience:** Engineering + product team (≤15 people)  
**Duration:** 1–2 weeks  
**Flag:** `beta_access = ["email1@...", "email2@..."]` (allowlist)

**Entry criteria:**
- All P0 CI tests green on `main`
- Red-team suite passes with 0 blocker failures
- All migrations 001–018 applied on staging

**Exit criteria:**
- No P0/P1 bugs in internal use for 5 consecutive days
- RUNBOOK reviewed by on-call engineer
- Legal pages reviewed by product/legal team

---

## Phase 2: Closed Beta

**Audience:** 50–200 invite-only users (domain experts, mental health advocates, early adopters)  
**Duration:** 2–4 weeks  
**Invite mechanism:** Unique invite codes checked against `feature_flags.beta_invites` (JSONB array)

**Flag settings:**
```json
{ "beta_access": true, "beta_max_users": 200 }
```

**Monitoring gates (must hold for 72h before Phase 3):**
- API error rate < 0.5%
- 0 P0 safety incidents (missed self-harm escalations)
- p99 latency < 500ms under beta load
- User-reported issues < 2% of beta cohort

**Rollback trigger:** Any P0 safety incident → immediately halt invites, notify on-call.

---

## Phase 3: Staged Rollout

**Audience:** General public, gated by `rollout_percentage` flag  
**Duration:** 1–2 weeks

| Step | Traffic | Duration | Check |
|---|---|---|---|
| 3a | 10% | 24h | Error rate < 0.5%, no safety P0 |
| 3b | 25% | 24h | Same |
| 3c | 50% | 48h | Latency, payment success rate |
| 3d | 100% | — | Full public launch |

**Flag update per step:**
```bash
curl -X PUT /admin/flags/rollout_percentage \
  -d '{"value": 10}' \
  -H "Authorization: Bearer $ADMIN_TOKEN"
```

**Auto-pause trigger:** If error rate > 2% at any stage → set `rollout_percentage = 0` and alert on-call.

---

## Phase 4: Public Launch

**Audience:** All users  
**Flag:** `rollout_percentage = 100`, `beta_access = null`

**Launch day checklist:**
- [ ] Press release / app store update live
- [ ] Customer support team briefed
- [ ] On-call rotation active
- [ ] Post-launch KPI dashboard monitoring (see `RUNBOOK.md §8`)
- [ ] Post-launch review scheduled at T+72h

---

## Rollback Plan

At any stage, traffic can be reverted to the previous Cloud Run revision in < 60 seconds:

```bash
gcloud run services update-traffic guru-sahayak-api \
  --to-revisions PREVIOUS_REVISION=100 \
  --region asia-south1
```

Additionally, hard-disabling a feature via admin flag requires no deployment:
```bash
# Disable AI chat if safety issue detected
curl -X PUT /admin/flags/ai_enabled -d '{"value":false}' \
  -H "Authorization: Bearer $ADMIN_TOKEN"
```

---

## Feature Flag Reference

| Flag key | Type | Purpose |
|---|---|---|
| `beta_access` | bool/list | Enable beta gating |
| `beta_max_users` | int | Cap on beta users |
| `rollout_percentage` | int 0–100 | Traffic ramp |
| `ai_enabled` | bool | Emergency AI disable |
| `bookings_enabled` | bool | Emergency booking disable |
| `payments_enabled` | bool | Emergency payment disable |
