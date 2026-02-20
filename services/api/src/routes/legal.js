/**
 * GS-068 — Legal pages API
 * GET /legal/privacy   — privacy policy
 * GET /legal/terms     — terms of service
 * GET /legal/disclaimer — AI disclaimer
 *
 * Public — no auth required.
 * Each document is served from docs/legal/*.md with YAML frontmatter parsed for version/updatedAt.
 */
import express from 'express'
import { readFileSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const router = express.Router()
const __dir = dirname(fileURLToPath(import.meta.url))
const LEGAL_DIR = resolve(__dir, '../../../../docs/legal')

/**
 * Parse YAML-style frontmatter from markdown files.
 * Supports: key: "value" or key: value (unquoted)
 */
function parseFrontmatter(content) {
    const match = content.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/m)
    if (!match) return { meta: {}, body: content }

    const meta = {}
    for (const line of match[1].split('\n')) {
        const [k, ...rest] = line.split(':')
        if (k) meta[k.trim()] = rest.join(':').trim().replace(/^"(.*)"$/, '$1')
    }
    return { meta, body: match[2].trim() }
}

function loadDoc(filename) {
    const raw = readFileSync(resolve(LEGAL_DIR, filename), 'utf8')
    const { meta, body } = parseFrontmatter(raw)
    return {
        version: meta.version ?? '1.0',
        updatedAt: meta.updatedAt ?? null,
        content: body,
    }
}

router.get('/privacy', (_req, res) => {
    try {
        res.json(loadDoc('privacy.md'))
    } catch {
        res.status(503).json({ error: 'Privacy policy temporarily unavailable' })
    }
})

router.get('/terms', (_req, res) => {
    try {
        res.json(loadDoc('terms.md'))
    } catch {
        res.status(503).json({ error: 'Terms temporarily unavailable' })
    }
})

router.get('/disclaimer', (_req, res) => {
    try {
        res.json(loadDoc('disclaimer.md'))
    } catch {
        res.status(503).json({ error: 'Disclaimer temporarily unavailable' })
    }
})

export default router
