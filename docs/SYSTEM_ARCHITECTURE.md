# Veriqra AI — System Architecture

## High-Level Stack

- **Backend API:** Python 3.12+ / FastAPI (`backend/app/main.py`) with Pydantic v2 request/response schemas (`backend/app/schemas/`) and centralized structured JSON error responses (`backend/app/core/errors.py`).
- **ORM & Persistence:** SQLAlchemy 2.0 (`backend/app/models/`) with Alembic schema migrations (`backend/alembic/`). Supports SQLite (`sqlite:///./veriqra_dev.db`, WAL mode enabled) for friction-free local runs and PostgreSQL (`postgresql+psycopg2://...`) for multi-user container/cloud deployments.
- **Frontend SPA:** React 19 + TypeScript + Vite 8 + Tailwind CSS (`frontend/src/`), bundled via `tsc -b && vite build`, linted with `oxlint`, and tested with Vitest + Testing Library.
- **Container Runtime:** Multi-stage Dockerfiles (`backend/Dockerfile`, `frontend/Dockerfile` with Nginx `/api/` reverse proxy) orchestrated in `docker-compose.yml`.

## Request & Data Flow

```text
React 19 SPA (Vite dev :5173 / Nginx :8080)
   │  HTTP JSON + Bearer JWT (proxied via /api/*)
   ▼
FastAPI Router Layer (backend/app/api/v1/)
   ├── deps.py: JWT signature + RevokedToken jti check + Workspace membership check
   ├── auth.py: Login + failed-attempt sliding-window rate limiter + Logout jti revocation
   ├── workspaces.py: Guidelines, Approved Facts, Terms, Disclaimers, Assets
   ├── submissions.py: Text ingestion & PDF/DOCX/TXT/Image parsing + SHA-256 hashing
   └── governance.py: ClaimGuard -> Smart Repair -> Human Review -> Audit Chain -> Passport -> Visual/Campaign
   │
   ▼
Service Layer (backend/app/services/)
   ├── document_parser.py (PyMuPDF, python-docx, Pillow)
   ├── claimguard_service.py (Deterministic verification & ClaimClassification)
   ├── repair_service.py (Repair proposals, inline edit, atomic apply, manual revisions)
   ├── review_service.py (Human review queue & non-auto-approvable decision gate)
   ├── audit_service.py (SHA-256 linked previous_hash -> entry_hash chain)
   ├── passport_service.py (HMAC-SHA256 passport signing & public-safe verification)
   └── visual_governance_service.py (Pillow color palette distance & resolution checks)
   │
   ▼
SQLAlchemy Models & Alembic Migrations (veriqra_dev.db / PostgreSQL)
```

## Security & Trust Boundaries

1. **Workspace Tenant Isolation:** Every workspace child route verifies membership via `workspace_service.check_user_workspace_access` before reading or mutating facts, submissions, findings, repairs, reviews, passports, or assets.
2. **Public vs. Internal Surface Separation:** `POST /api/v1/passports/verify` is unauthenticated by design and serializes `PublicPassportVerificationResponse`, deliberately omitting `workspace_id`, `submission_id`, `issued_by_id`, `issued_by_name`, and `signature_hmac`.
3. **Human-in-the-Loop Enforcement:** Only human accounts (`reviewer`, `brand_manager`, or `admin` workspace members) can transition review state to `approved` and trigger Approval Passport issuance; content revisions reset/invalidate prior approval assumptions and trigger a fresh verification run.
4. **No External Generative Call Dependency:** Current configuration defaults to `AI_PROVIDER="none"` and `rule_engine_version="1.0.0"`, guaranteeing predictable, zero-hallucination deterministic evaluation offline.
