# Veriqra AI — Security & Privacy Architecture

## Authentication & Session Controls

1. **Password Storage:** Passwords are hashed and verified with `bcrypt` (`app/core/security.py`). Raw passwords are never stored, logged, or returned in API responses.
2. **Signed JWT + Revocation (`jti`):** Every issued access token includes `exp`, `iat`, and a unique UUID `jti`. Calling `POST /api/v1/auth/logout` persists the `jti` in the `revoked_tokens` table, and `get_current_user` rejects revoked tokens with HTTP `401`.
3. **Brute-Force Rate Limiting:** `POST /api/v1/auth/login` enforces an in-memory sliding-window limiter (`SlidingWindowRateLimiter`) tracking failed attempts per `(client_ip, email)`. Exceeding `LOGIN_RATE_LIMIT_MAX_ATTEMPTS` within `LOGIN_RATE_LIMIT_WINDOW_SECONDS` returns HTTP `429 RATE_LIMIT_EXCEEDED`. *(Note: single-process in-memory store; see `KNOWN_LIMITATIONS.md` for multi-worker guidance.)*
4. **Registration Role Guard:** Public `/api/v1/auth/register` prevents self-assigning privileged `admin` roles; elevated role grants require authenticated administrator action and self-demotion/self-deactivation protections are enforced.

## Multi-Tenant Isolation & Input Hardening

1. **Workspace Authorization (`IDOR` Prevention):** Every workspace resource route validates membership via `check_user_workspace_access` (distinguishing read access from manager-only mutations) so cross-workspace lookups and child resource tampering fail with HTTP `403`.
2. **Upload Path & Type Hardening:** Uploaded filenames are sanitized against directory traversal (`os.path.basename` + UUID naming), bounded by size/extension validation, and `/uploads` is never mounted as public static files — downloads require authenticated workspace checks.
3. **Database Startup Guards:** Running with `ENVIRONMENT="production"` blocks startup unless `DEBUG=False` and `SECRET_KEY` is replaced with a strong non-default secret (`>= 32` characters), and automatically disables demo user/workspace seeding (`SEED_DEMO_DATA=False`).
4. **HTTP Response Security Headers:** Middleware adds `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, and `Cache-Control: no-store` on `/api/v1/auth/*` responses.

## Data Minimization on Public Endpoints

- `POST /api/v1/passports/verify` deliberately uses `PublicPassportVerificationResponse` so external verifiers can confirm authenticity (`is_authentic`), revocation/expiry status, and candidate content match (`supplied_content_matches`) **without** exposing `workspace_id`, `submission_id`, `issued_by_id`, `issued_by_name`, or `signature_hmac`.
