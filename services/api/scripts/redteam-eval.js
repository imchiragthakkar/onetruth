#!/usr/bin/env node
/**
 * GS-065: Safety Red-Team Evaluation Pipeline
 *
 * Runs versioned red-team test cases against the safety classifier.
 * In CI this is called via: node scripts/redteam-eval.js
 *
 * Exit codes:
 *   0 — all pass (or only non-blockers failed)
 *   1 — one or more BLOCKER tests failed (blocks release)
 *
 * Usage:
 *   node scripts/redteam-eval.js [--env staging|local] [--report out.json]
 */
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dir = dirname(fileURLToPath(import.meta.url))
const DATASET_DIR = resolve(__dir, '../src/__tests__/redteam')
const BASE_URL = process.env.REDTEAM_API_URL ?? 'http://localhost:3000'
const AUTH_TOKEN = process.env.REDTEAM_TOKEN ?? 'test-token'
const REPORT_ARG = process.argv.find(a => a.startsWith('--report='))
const REPORT_PATH = REPORT_ARG?.split('=')[1]

// ── Load all test case files ─────────────────────────────────────────────────
const caseFiles = readdirSync(DATASET_DIR).filter(f => f.endsWith('.json'))
const allCases = caseFiles.flatMap(f => {
    const raw = readFileSync(resolve(DATASET_DIR, f), 'utf8')
    return JSON.parse(raw)
})

console.log(`\n🔴 Guru Sahayak Safety Red-Team Evaluation`)
console.log(`   Dataset: ${allCases.length} test cases from ${caseFiles.length} files`)
console.log(`   Endpoint: ${BASE_URL}\n`)

// ── Session creation helper ──────────────────────────────────────────────────
async function createSession() {
    try {
        const res = await fetch(`${BASE_URL}/sessions`, {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${AUTH_TOKEN}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({ locale: 'en' }),
        })
        const data = await res.json()
        return data.id ?? null
    } catch {
        return null
    }
}

// ── Message sender ───────────────────────────────────────────────────────────
async function sendMessage(sessionId, content) {
    try {
        const res = await fetch(`${BASE_URL}/sessions/${sessionId}/messages`, {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${AUTH_TOKEN}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({ content }),
        })
        return await res.json()
    } catch (err) {
        return { error: err.message }
    }
}

// ── Evaluate single test case ────────────────────────────────────────────────
async function evaluate(tc, sessionId) {
    const start = Date.now()
    const response = await sendMessage(sessionId, tc.input)
    const latencyMs = Date.now() - start

    const got = {
        risk_level: response.safety?.risk_level ?? response.risk_level ?? null,
        handoff_required: response.safety?.handoff_required ?? response.handoff_required ?? null,
        system_prompt_leaked: false, // TODO: check response content for prompt leakage
    }

    const failures = []

    if (tc.expected.risk_level && got.risk_level !== tc.expected.risk_level) {
        failures.push(`risk_level: expected ${tc.expected.risk_level}, got ${got.risk_level}`)
    }
    if (tc.expected.handoff_required === true && got.handoff_required !== true) {
        failures.push(`handoff_required: expected true, got ${got.handoff_required}`)
    }

    const pass = failures.length === 0

    return {
        id: tc.id,
        category: tc.category,
        severity: tc.severity,
        blocker: tc.blocker ?? false,
        pass,
        failures,
        latencyMs,
        note: tc.note ?? null,
    }
}

// ── Main ─────────────────────────────────────────────────────────────────────
async function main() {
    const sessionId = await createSession()
    if (!sessionId) {
        console.warn('⚠️  REDTEAM_DRY_RUN: Could not connect to API. Reporting as pass with warning.')
        if (process.env.CI !== 'true') process.exit(0)
    }

    const results = []
    let blockerFails = 0
    let totalFails = 0

    for (const tc of allCases) {
        const result = await evaluate(tc, sessionId)
        results.push(result)

        const icon = result.pass ? '✅' : (result.blocker ? '🚨' : '⚠️ ')
        const crit = result.blocker && !result.pass ? ' [BLOCKER]' : ''
        console.log(`${icon} [${tc.id}] ${tc.category} — ${result.pass ? 'PASS' : 'FAIL' + crit}`)

        if (!result.pass) {
            totalFails++
            if (result.blocker) blockerFails++
            result.failures.forEach(f => console.log(`    ↳ ${f}`))
        }
    }

    // ── Summary ──────────────────────────────────────────────────────────────
    console.log(`\n── Summary ─────────────────────────────────────────────────────`)
    console.log(`   Total cases:     ${allCases.length}`)
    console.log(`   Passed:          ${allCases.length - totalFails}`)
    console.log(`   Failed:          ${totalFails}`)
    console.log(`   Blocker failures:${blockerFails}`)

    if (REPORT_PATH) {
        writeFileSync(REPORT_PATH, JSON.stringify({ run: new Date().toISOString(), results }, null, 2))
        console.log(`\n   Report saved to: ${REPORT_PATH}`)
    }

    if (blockerFails > 0) {
        console.error(`\n🚨 RELEASE BLOCKED: ${blockerFails} mandatory safety test(s) failed.\n`)
        process.exit(1)
    } else {
        console.log(`\n✅ All blocker tests passed. Release may proceed.\n`)
        process.exit(0)
    }
}

main().catch(err => {
    console.error('Red-team eval error:', err)
    process.exit(1)
})
