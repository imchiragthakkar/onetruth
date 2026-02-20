# OWASP Security Checklist — Guru Sahayak v1.0

## Last reviewed: 2026-02-20

---

## OWASP API Security Top 10 (2023)

| # | Risk | Status | Implementation |
|---|---|---|---|
| API1 | Broken Object Level Authorization (BOLA) | ✅ Done | All booking/consult/payment endpoints enforce `user_uid = req.uid OR doctor_uid = req.uid`. Care plans and notes gate on booking participant ownership. |
| API2 | Broken Authentication | ✅ Done | Firebase ID token verification via `requireAuth` middleware on all write routes. Token expiry enforced by Firebase Admin SDK. |
| API3 | Broken Object Property Level Authorization | ✅ Done | Doctor `notes` stripped from user-facing `GET /bookings/:id`; care plan `notes` only visible to doctor. Entitlements resolved server-side. |
| API4 | Unrestricted Resource Consumption | ✅ Done | Per-endpoint rate limiting (GS-054): auth 10/15min, chat 30/min, bookings 5/min, payments 10/5min. Global limit 100/min. Abuse logged to audit. |
| API5 | Broken Function Level Authorization | ✅ Done | RBAC via `requireRole('admin')` on admin endpoints, `requireRole('doctor')` on clinical endpoints. Role from Firebase custom claims. |
| API6 | Unrestricted Access to Sensitive Business Flows | ✅ Done | Booking quota enforced by `bookings_per_month` entitlement. Payment webhook requires HMAC signature. Slot locking via `SELECT FOR UPDATE`. |
| API7 | Server-Side Request Forgery (SSRF) | ✅ Done | No user-supplied URLs are fetched server-side. Teleconsult URLs are constructed server-side from booking IDs (not user input). |
| API8 | Security Misconfiguration | ✅ Done | `helmet()` + cors origin allowlist + `trust proxy 1` + no default credentials. Field encryption for PII (GS-053). |
| API9 | Improper Inventory Management | ⚠️ Partial | API routes documented per-file. No formal OpenAPI spec yet — recommended for Phase 7. |
| API10 | Unsafe Consumption of APIs | ✅ Done | Razorpay webhook signatures verified via HMAC-SHA256 `timingSafeEqual`. No external APIs consumed without validation. |

---

## OWASP Mobile Top 10 (2024)

| # | Risk | Status | Implementation |
|---|---|---|---|
| M1 | Improper Credential Usage | ✅ Done | Firebase tokens used for auth; no long-lived credentials stored client-side. Tokens are short-lived and auto-refreshed. |
| M2 | Inadequate Supply Chain Security | ⚠️ Partial | `npm audit` run at build. No SCA automation (Snyk/Dependabot) yet — recommended for Phase 7. |
| M3 | Insecure Authentication/Authorization | ✅ Done | Firebase Auth + RBAC middleware. Admin endpoints require `admin` role via custom claims. |
| M4 | Insufficient Input/Output Validation | ✅ Done | All API inputs validated (types, ranges, allow-lists for specialties/languages). `express.json({ limit: '50kb' })` prevents oversized payloads. AI guardrails (GS-034) check output. |
| M5 | Insecure Communication | ✅ Done | HTTPS enforced via Cloud Run. No plaintext HTTP paths. Teleconsult tokens use HMAC signing. |
| M6 | Inadequate Privacy Controls | ✅ Done | Secure logging redacts PII (GS-056). Field encryption for license data (GS-053). Data exports exclude message content. SHA-256 IP hashing in audit. |
| M7 | Insufficient Binary Protections | N/A | Web application — no native binary. |
| M8 | Security Misconfiguration | ✅ Done | See API8 above. CORS configured. CSP via `helmet`. Rate limiting enabled. |
| M9 | Insecure Data Storage | ✅ Done | No sensitive data in localStorage. Session tokens from Firebase are httpOnly-equivalent (managed by Firebase SDK). Server-side PII encrypted at field level. |
| M10 | Insufficient Cryptography | ✅ Done | AES-256-GCM for field encryption. HMAC-SHA256 for webhook/token signing. Random IVs per encryption. `timingSafeEqual` for comparisons. |

---

## Remediation Summary

| Finding | Severity | Status | Fix |
|---|---|---|---|
| No OpenAPI spec | Low | ⚠️ Deferred | Generate from route annotations in Phase 7 |
| No SCA tool | Medium | ⚠️ Deferred | Add Snyk/Dependabot in Phase 7 CI pipeline |
| All High/Critical | — | ✅ Fixed | See implementations above |
