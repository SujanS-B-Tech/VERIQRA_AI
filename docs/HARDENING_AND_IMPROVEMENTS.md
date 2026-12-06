# Veriqra AI — Engineering Hardening & Improvements Log

Building upon the verified Modules 1–11 codebase, the following security, governance, testing, and deployment upgrades were engineered across the platform:

## 1. Authentication, Session Revocation & Production Safety

- **Server-Side JWT Revocation (`jti` Denylist):** Added UUID `jti` claims to `create_access_token()`, created the `revoked_tokens` database table (`RevokedToken`), enforced `jti` validation in `get_current_user`, and added `POST /api/v1/auth/logout` wired into the frontend sign-out handler.
- **Brute-Force Rate Limiting:** Added `SlidingWindowRateLimiter` (`login_rate_limiter`) in `app/core/security.py` tracking failed login attempts by `(client_ip, email)`, returning structured HTTP `429 RATE_LIMIT_EXCEEDED` once `LOGIN_RATE_LIMIT_MAX_ATTEMPTS` is exceeded while clearing on valid authentication.
- **Production Demo-Seeding Gate:** Added `SEED_DEMO_DATA` setting (forced `False` whenever `ENVIRONMENT == "production"`) and created standalone `backend/scripts/seed_demo.py` CLI for explicit developer seeding.

## 2. Database Migrations (Alembic)

- Added `alembic>=1.13.0` to `backend/requirements.txt`, configured `backend/alembic.ini` and `backend/alembic/env.py` with `render_as_batch=True` for SQLite compatibility, and generated verified initial schema revision `c2eb3bd2ba21_initial_schema.py`.

## 3. ClaimGuard Explicit Classification & Provenance Transparency

- Added `ClaimClassification` enum (`VERIFIED`, `UNSUPPORTED`, `CONTRADICTED`, `EXPIRED_EVIDENCE`, `REQUIRES_HUMAN_REVIEW`) to every finding, surfaced cleanly as color-coded classification badges in `ClaimGuardPage.tsx`.
- Added explicit `rule_engine_version`, `ai_provider` (`"none"`), and `verified_claims_count` fields on `VerificationRunResponse`, while excluding `PASS` findings from penalty severity counts.

## 4. Smart Brand Repair Inline Editing & Manual Revision Commits

- Extended `PATCH /api/v1/workspaces/{workspace_id}/repairs/{repair_id}` and `SmartRepairPage.tsx` to allow authors to edit `proposed_snippet` text inline before accepting and applying repairs.
- Added `POST /api/v1/workspaces/{workspace_id}/submissions/{submission_id}/revisions` (`save_manual_revision`) and a Manual Revision Editor panel in `SmartRepairPage.tsx` so editors can rewrite full copy, record a new immutable `SubmissionVersion`, re-segment text, and automatically re-run ClaimGuard without bypassing human review.

## 5. Public-Safe Approval Passport & Tamper Detection UI/API

- Added unauthenticated `POST /api/v1/passports/verify` returning `PublicPassportVerificationResponse` (stripping sensitive `workspace_id`, `submission_id`, `issued_by_*`, and `signature_hmac` fields) and supporting optional `content_text` SHA-256 comparison (`supplied_content_matches`).
- Unlocked the `passport` route in `App.tsx` and upgraded `ApprovalPassportPage.tsx` so external verifiers can paste either a `passport_number` or 64-char `passport_hash` plus candidate copy to observe `MATCH` vs. `TAMPERED / MISMATCH` immediately.

## 6. Automated QA, Cleanup & Containerization

- Removed unused Vite template scaffold artifacts (`src/App.css`, `src/assets/react.svg`, `src/assets/vite.svg`).
- Added `backend/tests/test_hardening_and_governance.py` (covering logout revocation, 429 rate limiting, production seed gate, ClaimClassification values, manual repair edit/revision, and public passport tamper detection).
- Configured **Vitest + React Testing Library + jsdom** in `frontend/` with real component/integration tests (`frontend/src/test/App.test.tsx`).
- Added `backend/Dockerfile`, `frontend/Dockerfile`, `frontend/nginx.conf`, and `docker-compose.yml` under **PHILPZO** attribution (**Sujan S**).
