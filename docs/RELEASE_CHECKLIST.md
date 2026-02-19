# Release Checklist
## Guru Sahayak v1.0

**Last Updated:** 2026-02-19  
**Owner:** QA Lead

---

> Copy this checklist for every staging and production release. Track sign-offs in the release PR description.

---

## Stage 1 — Pre-Release (Dev → Stage)

### Code Quality
- [ ] All feature PRs merged to `dev` and peer-reviewed (min. 1 approver)
- [ ] `npm run lint` passes with zero errors
- [ ] `npm run build` succeeds cleanly
- [ ] No `console.log` or debug code in production paths

### Tests
- [ ] Unit tests passing (run `npm test`)
- [ ] E2E smoke tests passing on dev environment
- [ ] AI response quality spot-check (5 sample prompts reviewed)
- [ ] Crisis escalation flow manually tested end-to-end

### Security
- [ ] `npm audit --audit-level=high` returns zero critical/high vulnerabilities
- [ ] New environment variables added to `.env.example` and documented
- [ ] No secrets committed to repository (`git log --all` checked)
- [ ] Firebase Security Rules reviewed for new collections/fields
- [ ] Prompt injection test run against new AI flows

### Privacy
- [ ] New data fields documented in `DATA_POLICY.md`
- [ ] User delete flow tested for new data types
- [ ] Analytics events reviewed — no PII in event properties
- [ ] Crisis log format verified — anonymised (no UIDs, no message content)

---

## Stage 2 — Staging Gate (Stage)

### Deployment
- [ ] Deployment to staging environment successful (CI green)
- [ ] Staging Firebase project confirmed (not prod)
- [ ] App version number incremented in `package.json`
- [ ] Feature flags set correctly for staging

### QA Verification
- [ ] Full regression smoke test on staging (20-point checklist passes)
- [ ] Crisis escalation tested on staging with test account
- [ ] Export/Delete user flow tested on staging
- [ ] Hindi and English language flows verified

### Performance
- [ ] Lighthouse score ≥ 80 on staging (performance + accessibility)
- [ ] API P95 response time < 2000ms (check Firebase console)
- [ ] No memory leaks observed in 5-minute soak test

### Sign-Offs
- [ ] **QA Lead:** Sign off on test results
- [ ] **AI Safety Lead:** Sign off on AI behaviour review
- [ ] **SecOps Lead:** Sign off on security scan results

---

## Stage 3 — Production Release (Stage → Main)

### Final Checks
- [ ] PR from `stage` → `main` opened and reviewed by Engineering Lead
- [ ] All Stage 2 sign-offs complete
- [ ] Release notes written and appended below
- [ ] Emergency hotline numbers in the app are current and tested
- [ ] Rollback plan documented (see Section 4)

### Deployment
- [ ] Production deployment triggered via CI (never manual)
- [ ] Deployment monitored for 15 minutes post-deploy
- [ ] Error rate in Firebase Crashlytics ≤ baseline
- [ ] Confirm production Firebase project (not staging)

### Post-Deploy
- [ ] Inform team via communication channel (#releases)
- [ ] Monitor user reports for 24 hours
- [ ] Mark release tag in Git: `git tag v1.x.x && git push origin v1.x.x`

---

## 4. Rollback Plan

If a critical issue is detected post-production deployment:

### Step 1 — Assess (< 5 minutes)
Determine severity:
- **P0 (User data at risk / crisis feature broken):** Immediate rollback
- **P1 (Core feature broken for > 20% users):** Rollback within 30 minutes
- **P2 (Minor bug):** Hotfix PR, no rollback

### Step 2 — Rollback Procedure
```bash
# Identify last good release tag
git log --oneline --tags --no-walk

# Fast-forward revert to last good tag
git checkout main
git revert HEAD  # or reset to last good commit SHA

# Re-trigger production deployment via CI push
git push origin main
```

### Step 3 — Communicate
- Notify team immediately on #incidents
- If 50+ users affected: prepare user-facing status message
- Root cause analysis required within 48 hours for all P0/P1

---

## 5. Release Notes Template

```markdown
## Release vX.X.X — YYYY-MM-DD

### What's New
- Feature A: description

### Bug Fixes
- Fixed: description

### Security
- Updated: dependency X to version Y

### Known Issues
- None
```
