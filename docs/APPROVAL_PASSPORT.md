# Veriqra AI — SHA-256 Approval Passports Specification

An **Approval Passport** (Module 9) is a tamper-evident cryptographic record binding human editorial sign-off to the exact byte sequence of verified content and its Brand Evidence Vault snapshot at approval time.

## Cryptographic Structure

Each `ApprovalPassport` stores and verifies:
- `passport_number`: Human-readable certificate identifier (`VQ-YYYYMMDD-XXXXXXXX`).
- `content_sha256`: Canonical SHA-256 hex digest of the submission's `raw_text` at the approved `version_number`.
- `evidence_snapshot_hash`: SHA-256 digest of the workspace evidence rules/facts snapshot active during ClaimGuard verification.
- `passport_hash`: SHA-256 commitment over the passport payload fields (`passport_number`, `submission_id`, `version_number`, `content_sha256`, `evidence_snapshot_hash`, `issued_at`).
- `signature_hmac`: HMAC-SHA256 signature computed using the server's `SECRET_KEY` and verified with constant-time comparison (`hmac.compare_digest`).

## Verification & Tamper Detection Workflow

1. **Workspace Internal Verification (`GET /api/v1/workspaces/{ws_id}/passports/{id}/verify`):**
   - Verifies `signature_hmac` (`is_authentic`), compares `passport.content_sha256` against the submission's current `sha256_hash` (`content_matches_current`), checks `is_revoked`, and checks `expires_at` (`status_label`: `"valid"`, `"tampered"`, `"revoked"`, `"expired"`).
2. **Public-Safe Verification (`POST /api/v1/passports/verify`):**
   - Accepts `{ "identifier": "<passport_number or passport_hash>", "content_text": "<optional text>" }`.
   - Recomputes `signature_hmac` and verifies current stored content integrity.
   - If `content_text` is provided, computes canonical `SHA-256(content_text.strip())` (normalization matching ingestion) and returns `supplied_content_matches: true | false` — immediately detecting even a single modified digit, word, or claim after approval.
   - Redacts internal workspace IDs, user IDs, issuer names, and the raw `signature_hmac` key material from the unauthenticated response.

## Revocation

Authorized workspace managers/reviewers/admins can revoke any issued passport (`POST /api/v1/workspaces/{ws_id}/passports/{id}/revoke`) with a mandatory reason, causing subsequent verifications to return `is_revoked: true` and `status_label: "revoked"`.
