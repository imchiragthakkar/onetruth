import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { encrypt, decrypt, isEncrypted } from '../lib/crypto.js'

// Set a test key in env before module loads
process.env.FIELD_ENCRYPTION_KEY = 'a'.repeat(64) // 32 bytes of 0xaa

describe('crypto.js — AES-256-GCM', () => {
    it('encrypt returns enc:-prefixed string', () => {
        const stored = encrypt('hello world')
        expect(stored).toMatch(/^enc:/)
    })

    it('decrypt recovers original plaintext', () => {
        const original = 'MH-12345'
        const stored = encrypt(original)
        expect(decrypt(stored)).toBe(original)
    })

    it('round-trip handles unicode / special chars', () => {
        const original = 'Dr. Priya Nair — India 🇮🇳 (license: #98765)'
        expect(decrypt(encrypt(original))).toBe(original)
    })

    it('each encryption produces a different ciphertext (random IV)', () => {
        const a = encrypt('same text')
        const b = encrypt('same text')
        expect(a).not.toBe(b)
        // But both decrypt to same plaintext
        expect(decrypt(a)).toBe('same text')
        expect(decrypt(b)).toBe('same text')
    })

    it('isEncrypted returns true for enc: prefix', () => {
        expect(isEncrypted(encrypt('test'))).toBe(true)
    })

    it('isEncrypted returns false for plaintext', () => {
        expect(isEncrypted('MH-12345')).toBe(false)
    })

    it('isEncrypted returns false for null / undefined', () => {
        expect(isEncrypted(null)).toBe(false)
        expect(isEncrypted(undefined)).toBe(false)
    })

    it('decrypt passes through non-encrypted values (migration-safe)', () => {
        expect(decrypt('plain value')).toBe('plain value')
        expect(decrypt(null)).toBeNull()
    })

    it('decrypt throws on tampered ciphertext', () => {
        const stored = encrypt('real data')
        const tampered = stored.replace(/.$/, stored.at(-1) === 'A' ? 'B' : 'A')
        expect(() => decrypt(tampered)).toThrow()
    })
})
