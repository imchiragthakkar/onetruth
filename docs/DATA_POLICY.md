# Data Policy & Retention Plan
## Guru Sahayak v1.0

**Last Updated:** 2026-02-19  
**Status:** Draft  
**Owner:** SecOps + Legal  
**Applicable Standards:** India DPDP Act 2023, GDPR (for international users)

---

## 1. Data We Collect

| Data Type | What | Where Stored | Purpose |
|---|---|---|---|
| Account Data | Email, display name, DOB range, language preference | Firestore `users/` | Authentication, personalisation |
| Session Data | Chat messages (user + AI), timestamps | Firestore `sessions/` | Session history, context continuity |
| Safety Flags | Anonymised crisis event logs (no PII) | Firestore `safety_logs/` | Safety review and policy improvement |
| Analytics | Page views, feature usage (anonymised) | Firebase Analytics | Product improvement |
| Device Data | Device type, OS, app version | Firebase Crashlytics | Bug fixing |
| Inferred Data | Age group, guidance domain preferences | Firestore `users/` | Personalisation |

### Data We Explicitly Do NOT Collect
- Government IDs or Aadhaar numbers
- Financial information
- Biometric data
- Precise geolocation
- Contacts or social graph

---

## 2. Retention Periods

| Data Type | Retention Period | Basis |
|---|---|---|
| Account Data | Until account deleted | User consent |
| Session Messages | 30 days active; deleted on account deletion | Minimal retention |
| Anonymised Safety Logs | 12 months | Safety review requirement |
| Analytics Data | 26 months (Firebase default) | Legitimate interest |
| Crashlytics Data | 90 days | Bug fixing |
| Backup exports | 7 days | Disaster recovery |

---

## 3. Data Storage & Security

| Requirement | Implementation |
|---|---|
| Encryption at rest | Firebase/GCP default AES-256 |
| Encryption in transit | TLS 1.3 enforced |
| Access control | Firebase Security Rules + service-account IAM |
| PII segregation | PII in `users/` collection, never in logs |
| AI model training | User data is NOT used to train AI models |
| Third-party sharing | None. We do not sell or share user data with advertisers |

---

## 4. User Rights (DPDP + GDPR)

### 4.1 Right to Access
Users can request a copy of all their data within **30 days** via the in-app "Export My Data" flow.

**Export Flow:**
1. User initiates from Settings → Privacy → Export My Data
2. System generates a JSON export of `users/` + `sessions/` records
3. Secure download link sent to registered email (link expires in 24h)

### 4.2 Right to Erasure (Delete Account)
Users can permanently delete their account from Settings → Account → Delete Account.

**Deletion Flow:**
1. User confirms deletion via email OTP
2. All `users/` and `sessions/` records deleted within **7 days**
3. Anonymised safety logs retained for 12 months (no PII, just event flags)
4. Confirmation email sent on completion
5. Account cannot be recovered after deletion

### 4.3 Right to Correction
Users can update their name, language preference, and DOB range from Profile Settings at any time.

### 4.4 Right to Object / Withdraw Consent
Users can opt out of analytics at any time from Settings → Privacy → Analytics. Consent withdrawal applies prospectively.

---

## 5. Children & Minors Policy

- Minimum age: **14 years**
- For users 14–17, the app operates in a conservative guidance mode with additional safety guardrails
- We do not knowingly collect data from users under 14; accounts that appear under-age are flagged for review and suspended

---

## 6. Data Breach Response

In the event of a data breach:
1. Incident detected → Engineering on-call notified within 1 hour
2. Scope assessed within 4 hours
3. Affected users notified within 72 hours (DPDP requirement)
4. Regulatory notification filed if > 100 users affected
5. Post-mortem published internally within 14 days

---

## 7. Policy Review

This policy is reviewed annually or upon any significant product change.

**Next review:** 2027-02-19  
**Reviewers:** SecOps Lead, Legal, Product Lead
