# Key Rotation Plan — Field Encryption

## Overview

Guru Sahayak uses **AES-256-GCM** field-level encryption for sensitive columns:
- `doctor_profiles.license_number`
- `doctor_profiles.license_authority`
- `bookings.notes` (doctor-private consult notes)

The encryption key is stored in the `FIELD_ENCRYPTION_KEY` environment variable (32 bytes as 64 hex characters).

## Current Key

```
Env variable:  FIELD_ENCRYPTION_KEY
Format:        64 hex characters (= 32 bytes)
Storage:       Cloud Run secret manager / .env (never committed to Git)
```

## Generating a New Key

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

## Rotation Procedure

1. **Generate** a new 32-byte hex key.
2. **Add** the new key as `FIELD_ENCRYPTION_KEY_NEW` in the secret manager.
3. **Deploy** a migration script that:
   - Reads all rows with `enc:` prefix in the encrypted columns
   - Decrypts each value using the **old** key (`FIELD_ENCRYPTION_KEY`)
   - Re-encrypts using the **new** key (`FIELD_ENCRYPTION_KEY_NEW`)
   - Updates the row in a transaction
4. **Swap** `FIELD_ENCRYPTION_KEY` to the new value and remove `_NEW`.
5. **Re-deploy** the API with the updated env var.
6. **Verify** by reading a known encrypted field and confirming it decrypts correctly.
7. **Revoke** the old key from the secret manager.

## Rotation Schedule

| Trigger | Action |
|---|---|
| Every 90 days | Routine rotation |
| Key compromise suspected | Immediate rotation |
| Personnel change (with key access) | Immediate rotation |

## Audit

All rotation events should be logged as `admin.key_rotated` in `audit_log` with:
- `resource_type: 'encryption_key'`
- `metadata: { rotatedAt, rotatedBy }`

## Emergency Procedure

If the active key is lost:
1. Encrypted data **cannot be recovered** without the key.
2. Check Cloud Run revision history — previous deployments may reference the old key.
3. If unrecoverable: affected columns must be treated as lost data; notify affected doctors.
