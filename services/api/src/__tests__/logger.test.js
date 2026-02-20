import { describe, it, expect, vi, beforeEach } from 'vitest'

// Capture stdout / stderr writes
function captureOutput(fn) {
    const lines = []
    const origWrite = process.stdout.write.bind(process.stdout)
    process.stdout.write = (chunk) => { lines.push(chunk); return true }
    fn()
    process.stdout.write = origWrite
    return lines.join('')
}

function captureStderr(fn) {
    const lines = []
    const origWrite = process.stderr.write.bind(process.stderr)
    process.stderr.write = (chunk) => { lines.push(chunk); return true }
    fn()
    process.stderr.write = origWrite
    return lines.join('')
}

describe('logger.js — structured logging + redaction', () => {
    let logger

    beforeEach(async () => {
        // Reset module so env var changes take effect
        vi.resetModules()
        delete process.env.DEBUG_MODE
        delete process.env.DEBUG_EXPIRES_AT
            ; ({ logger } = await import('../lib/logger.js'))
    })

    it('logger.info writes JSON to stdout', () => {
        const out = captureOutput(() => logger.info('test event'))
        const parsed = JSON.parse(out.trim())
        expect(parsed.level).toBe('info')
        expect(parsed.msg).toBe('test event')
        expect(parsed.ts).toBeDefined()
    })

    it('redacts "content" field', () => {
        const out = captureOutput(() => logger.info('chat', { content: 'I feel sad' }))
        expect(out).toContain('[REDACTED]')
        expect(out).not.toContain('I feel sad')
    })

    it('redacts "notes" field', () => {
        const out = captureOutput(() => logger.info('notes', { notes: 'patient disclosed...' }))
        expect(out).not.toContain('patient disclosed')
        expect(out).toContain('[REDACTED]')
    })

    it('redacts nested sensitive fields', () => {
        const out = captureOutput(() =>
            logger.info('req', { headers: { authorization: 'Bearer abc123' } })
        )
        expect(out).not.toContain('abc123')
        expect(out).toContain('[REDACTED]')
    })

    it('does NOT redact non-sensitive fields', () => {
        const out = captureOutput(() => logger.info('booking', { bookingId: 'abc-123', status: 'confirmed' }))
        expect(out).toContain('abc-123')
        expect(out).toContain('confirmed')
    })

    it('logger.debug is suppressed when DEBUG_MODE is not set', async () => {
        vi.resetModules()
        process.env.DEBUG_MODE = '0'
        const { logger: l } = await import('../lib/logger.js')
        const out = captureStderr(() => l.debug('hidden'))
        expect(out).toBe('')
    })

    it('logger.debug emits when DEBUG_MODE=1 and not expired', async () => {
        vi.resetModules()
        process.env.DEBUG_MODE = '1'
        process.env.DEBUG_EXPIRES_AT = new Date(Date.now() + 60_000).toISOString()
        const { logger: l } = await import('../lib/logger.js')
        const out = captureStderr(() => l.debug('visible debug'))
        expect(out).toContain('visible debug')
    })

    it('logger.debug suppressed after DEBUG_EXPIRES_AT', async () => {
        vi.resetModules()
        process.env.DEBUG_MODE = '1'
        process.env.DEBUG_EXPIRES_AT = new Date(Date.now() - 1000).toISOString()
        const { logger: l } = await import('../lib/logger.js')
        const out = captureStderr(() => l.debug('should be hidden'))
        expect(out).toBe('')
    })
})
