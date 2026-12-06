# Veriqra AI — Known Limitations & Scope Boundaries

To maintain strict technical accuracy, the following boundaries reflect the exact state of the current codebase:

1. **Deterministic Verification Engine (No Live External LLM):**
   - `ClaimGuard` executes deterministic token-overlap, regex terminology, expiration, numeric percentage contradiction, and channel disclaimer checks (`ai_provider="none"`, `rule_engine_version="1.0.0"`).
   - It does **not** perform semantic paraphrasing inference via OpenAI/Gemini/Anthropic APIs. Paraphrased claims that share low word overlap with an `ApprovedFact` are conservatively flagged as `UNSUPPORTED` or `REQUIRES_HUMAN_REVIEW`.

2. **In-Memory Login Rate Limiter (Single-Process Scope):**
   - `SlidingWindowRateLimiter` in `backend/app/core/security.py` runs thread-safely in process memory. In multi-worker/multi-replica deployments, rate-limit buckets are per-worker unless backed by a shared store such as Redis.

3. **OCR Binary Availability (`tesseract`):**
   - `pytesseract` is listed in `backend/requirements.txt` and guarded cleanly if unavailable, whereas `PyMuPDF` (`fitz`), `pypdf`, `python-docx`, and `Pillow` run natively in Python. Scanned image-only PDFs or screenshots require the system `tesseract` binary on `PATH` for OCR text extraction; otherwise, image visual governance metadata and resolution/palette checks still succeed.

4. **SQLite Development Default vs. Managed PostgreSQL:**
   - Default local `DATABASE_URL` uses SQLite (`veriqra_dev.db` in WAL mode) for zero-setup evaluation. Multi-user cloud deployments should use PostgreSQL via `docker-compose.yml` or managed Postgres environment configuration.

5. **Deployment Verification Scope:**
   - All backend unit/integration tests, Alembic migrations, frontend build/lint/Vitest suites, and live `uvicorn` HTTP workflows are verified on the local workstation; container image builds (`docker compose build`) and external public cloud hosting were not executed in this offline evaluation step unless explicitly run by the operator.
