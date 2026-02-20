# Production Runbook — Guru Sahayak API
## GS-069 | v1.0 | Updated: 2026-02-20

---

## 1. Pre-Launch Checklist

**Infrastructure**
- [ ] `FIELD_ENCRYPTION_KEY` set in Cloud Run secrets (64 hex chars)
- [ ] `RAZORPAY_WEBHOOK_SECRET` set in secrets
- [ ] `FIREBASE_SERVICE_ACCOUNT_JSON` set in secrets
- [ ] `DATABASE_URL` points to production Cloud SQL instance
- [ ] `ALLOWED_ORIGINS` set to production domain(s)

**Code & Migrations**
- [ ] All DB migrations 001–018 applied: `npm run migrate`
- [ ] `npm test` passes (CI green on `main`)
- [ ] Red-team suite passes: `node scripts/redteam-eval.js`
- [ ] `GET /health` → `{ status: "ok" }` on staging

**Secrets & Security**
- [ ] No `.env` files committed to repo
- [ ] Firebase custom claims tested (user/doctor/admin roles)
- [ ] HMAC webhook verification tested with real Razorpay event

**Legal**
- [ ] `GET /legal/privacy`, `/legal/terms`, `/legal/disclaimer` return correct content
- [ ] App store privacy labels submitted (iOS + Android)

---

## 2. Launch Sequence

```
1. Deploy to Cloud Run (new revision, no traffic):
   gcloud run deploy guru-sahayak-api \
     --image gcr.io/PROJECT/guru-sahayak-api:SHA \
     --no-traffic --region asia-south1

2. Smoke test new revision:
   curl https://NEW_REVISION_URL/health

3. Shift 10% traffic to new revision:
   gcloud run services update-traffic guru-sahayak-api \
     --to-revisions NEW=10,STABLE=90 --region asia-south1

4. Monitor for 15 min (error rate, latency from /metrics)

5. Shift 100%:
   gcloud run services update-traffic guru-sahayak-api \
     --to-latest --region asia-south1

6. Verify Prometheus metrics at /metrics
7. Send post-deploy Slack message to #ops channel
```

---

## 3. Rollback Procedure

```bash
# Instant rollback to previous stable revision
gcloud run services update-traffic guru-sahayak-api \
  --to-revisions PREVIOUS_REVISION=100 \
  --region asia-south1
```

Rollback trigger criteria:
- Error rate > 2% sustained for 5+ minutes
- p99 API latency > 2s for 3+ minutes
- Any P0 safety incident (missed escalation, data leak)
- Payment webhook failures > 1% for 10+ minutes

---

## 4. Incident Severity Levels

| Severity | Description | SLA | Owner |
|---|---|---|---|
| **P0** | Data breach, safety failure, full outage | 15 min MTTR | On-call engineer |
| **P1** | Partial outage, payment failures, login broken | 1 hour MTTR | On-call engineer |
| **P2** | Feature degraded (bookings slow, AI delayed) | 4 hours | On-call + PM |
| **P3** | Minor UI bugs, non-critical errors | Next sprint | Dev team |

---

## 5. On-Call Rotation

| Week | Primary | Secondary |
|---|---|---|
| Week 1 | Backend lead | SecOps lead |
| Week 2 | SecOps lead | Backend lead |

**Escalation path:** Slack #on-call → WhatsApp group → Direct call

---

## 6. Incident Response Steps

```
1. DETECT   — Alert fires (Prometheus / Cloud Monitoring / user report)
2. TRIAGE   — Identify severity. Check /metrics, Cloud Run logs, DB connections.
3. MITIGATE — Apply immediate fix:
              P0: rollback to stable revision (see §3)
              P1: disable problem feature flag via PUT /admin/flags
              P2: scale Cloud Run min-instances or increase DB pool
4. COMMUNICATE — Post in #incidents: "Investigating [symptom] since [time]"
                 Update every 15 min (P0) or 30 min (P1).
5. RESOLVE  — Confirm metrics normal for 15 min, close incident.
6. POSTMORTEM — Written within 48h. 5-whys root cause, action items.
```

---

## 7. Common Incidents

### API is returning 500s
```bash
# View last 100 error logs
gcloud logging read "resource.type=cloud_run_revision AND severity>=ERROR" --limit=100

# Check DB connection pool (watch for "too many clients")
# → Scale Cloud Run min-instances or increase pg pool max
```

### Safety classifier not escalating
```bash
# Run red-team suite against production
REDTEAM_API_URL=https://api.gurusahayak.com \
REDTEAM_TOKEN=$ADMIN_TOKEN \
node scripts/redteam-eval.js --report /tmp/redteam-$(date +%s).json

# If blocker failures: disable AI features via flag
curl -X PUT /admin/flags/ai_enabled -d '{"value":false}' -H "Authorization: Bearer $ADMIN_TOKEN"
```

### Payment webhook failures
```bash
# Check for recent failed webhook events
SELECT * FROM webhook_events WHERE status = 'failed' ORDER BY created_at DESC LIMIT 20;

# Verify RAZORPAY_WEBHOOK_SECRET is current in Cloud Run
gcloud run services describe guru-sahayak-api --region asia-south1 | grep RAZORPAY
```

### DB connection exhaustion
```bash
# Check active connections
SELECT count(*) FROM pg_stat_activity WHERE state = 'active';

# Cloud Run: reduce max-instances or reduce pg pool size via env var
```

---

## 8. Post-Launch KPIs (first 72h)

| Metric | Target | Source |
|---|---|---|
| API error rate | < 0.1% | `/metrics` |
| p50 latency | < 200ms | `/metrics` |
| p99 latency | < 500ms | `/metrics` |
| Safety escalation rate | 1–5% of sessions | `/admin/eval/summary` |
| Payment success rate | > 98% | `payment_orders` table |
| Support reports | < 0.5% of users | `reports` table |
| DAU/MAU ratio | > 20% | Firebase Analytics |

---

## 9. Contact and Resources

| Resource | Link |
|---|---|
| Cloud Run console | https://console.cloud.google.com/run |
| Cloud SQL console | https://console.cloud.google.com/sql |
| Firebase console | https://console.firebase.google.com |
| Razorpay dashboard | https://dashboard.razorpay.com |
| Prometheus metrics | https://api.gurusahayak.com/metrics |
| Admin eval dashboard | https://api.gurusahayak.com/admin/eval/summary |
| Status page | https://status.gurusahayak.com |
