/**
 * Structured logger with automatic field redaction — GS-056
 *
 * NEVER logs raw chat content, patient notes, auth tokens, or license numbers.
 *
 * Redaction rules:
 *   - Any key in REDACT_KEYS → value replaced with '[REDACTED]'
 *   - Applied recursively on object payloads before serialisation
 *
 * Debug mode:
 *   - Set DEBUG_MODE=1 + DEBUG_EXPIRES_AT=<ISO timestamp> in env
 *   - Auto-disables after DEBUG_EXPIRES_AT (max 4 hours recommended)
 *   - Debug output goes to stderr only, never to structured log aggregators
 */

const REDACT_KEYS = new Set([
    'content',        // chat message bodies
    'message',        // raw message text
    'notes',          // doctor private consult notes
    'token',          // any token or key
    'authorization',  // HTTP auth header
    'license_number', // doctor PII
    'license_authority',
    'password',
    'secret',
    'key',
    'credit_card',
    'pan',
])

function redact(obj, depth = 0) {
    if (depth > 6 || obj == null || typeof obj !== 'object') return obj
    if (Array.isArray(obj)) return obj.map((v) => redact(v, depth + 1))
    const out = {}
    for (const [k, v] of Object.entries(obj)) {
        out[k] = REDACT_KEYS.has(k.toLowerCase()) ? '[REDACTED]' : redact(v, depth + 1)
    }
    return out
}

function isDebugEnabled() {
    if (process.env.DEBUG_MODE !== '1') return false
    const exp = process.env.DEBUG_EXPIRES_AT
    if (!exp) return false
    return new Date(exp) > new Date()
}

function format(level, msg, meta) {
    const entry = {
        ts: new Date().toISOString(),
        level,
        msg,
        ...(meta ? redact(meta) : {}),
    }
    return JSON.stringify(entry)
}

function write(level, stream, msg, meta) {
    stream.write(format(level, msg, meta) + '\n')
}

export const logger = {
    info: (msg, meta) => write('info', process.stdout, msg, meta),
    warn: (msg, meta) => write('warn', process.stderr, msg, meta),
    error: (msg, meta) => write('error', process.stderr, msg, meta),
    debug: (msg, meta) => {
        if (isDebugEnabled()) write('debug', process.stderr, msg, meta)
    },
}
