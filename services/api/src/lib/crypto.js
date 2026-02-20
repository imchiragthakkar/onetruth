import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto'

const ALGORITHM = 'aes-256-gcm'
const IV_BYTES = 12   // 96-bit IV recommended for GCM
const TAG_BYTES = 16
const PREFIX = 'enc:'

/** Load and validate the field encryption key once. */
function loadKey() {
    const hex = process.env.FIELD_ENCRYPTION_KEY
    if (!hex) throw new Error('FIELD_ENCRYPTION_KEY env var is not set')
    const buf = Buffer.from(hex, 'hex')
    if (buf.length !== 32) throw new Error('FIELD_ENCRYPTION_KEY must be exactly 32 bytes (64 hex chars)')
    return buf
}

let _key = null
function key() {
    if (!_key) _key = loadKey()
    return _key
}

/**
 * Encrypt a plaintext string.
 * @returns {string}  Prefixed stored string: `enc:<base64>`
 *                    where base64 encodes `iv (12 bytes) + tag (16 bytes) + ciphertext`.
 */
export function encrypt(plaintext) {
    if (plaintext == null) return plaintext
    const iv = randomBytes(IV_BYTES)
    const cipher = createCipheriv(ALGORITHM, key(), iv)
    const ct = Buffer.concat([cipher.update(String(plaintext), 'utf8'), cipher.final()])
    const tag = cipher.getAuthTag()
    // Pack: iv | tag | ciphertext
    const packed = Buffer.concat([iv, tag, ct])
    return PREFIX + packed.toString('base64')
}

/**
 * Decrypt a stored encrypted string.
 * Passes through non-encrypted values unchanged.
 * @returns {string|null}
 */
export function decrypt(stored) {
    if (stored == null) return stored
    if (!isEncrypted(stored)) return stored   // migration-safe passthrough
    const packed = Buffer.from(stored.slice(PREFIX.length), 'base64')
    const iv = packed.subarray(0, IV_BYTES)
    const tag = packed.subarray(IV_BYTES, IV_BYTES + TAG_BYTES)
    const ct = packed.subarray(IV_BYTES + TAG_BYTES)
    const decipher = createDecipheriv(ALGORITHM, key(), iv)
    decipher.setAuthTag(tag)
    try {
        return Buffer.concat([decipher.update(ct), decipher.final()]).toString('utf8')
    } catch {
        throw new Error('Decryption failed — invalid ciphertext or wrong key')
    }
}

/**
 * Returns true if the value was encrypted by this module.
 * Use to safely handle rows that were written before encryption was enabled.
 */
export function isEncrypted(val) {
    return typeof val === 'string' && val.startsWith(PREFIX)
}
