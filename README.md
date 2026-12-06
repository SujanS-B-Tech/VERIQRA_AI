# Veriqra AI — Intelligence Behind Brand Integrity

> **Pre-publication Brand Governance, Claim Verification & Cryptographic Approval Platform**  
> **Parent Organization:** PHILPZO — *THINK BEYOND. CREATE BEYOND.*  
> **Primary Contributor:** Sujan S under PHILPZO *(subject to actual contributor and IP verification)*  
> **Core Philosophy:** *AI recommends. Evidence explains. Humans decide.*

---

## 1. What Veriqra AI Does

Veriqra AI acts as a pre-publication editorial governance firewall across 11 integrated modules:

- **M1 Foundation & Health Telemetry:** Environment validation, DB connectivity & readiness probes, structured error responses.
- **M2 Auth, RBAC & Session Revocation:** `bcrypt` password hashing, JWT tokens with UUID `jti` revocation on `POST /api/v1/auth/logout`, failed-login sliding-window rate limiting (`429`), and 4-tier RBAC (`admin`, `brand_manager`, `content_creator`, `reviewer`).
- **M3 Brand Evidence Vault:** Workspace-isolated guidelines, versioned/expiring Approved Facts with citations, terminology rules, channel disclaimers, and brand assets.
- **M4 Multi-Format Ingestion:** Direct text, `.txt`, `.pdf` (PyMuPDF / pypdf), `.docx` (python-docx), and image uploads (Pillow) segmented with canonical SHA-256 fingerprints.
- **M5 ClaimGuard Verification Engine:** Deterministic claim/fact alignment, numeric percentage contradiction detection, expired-fact alerts, terminology & disclaimer enforcement, with explicit `ClaimClassification` (`VERIFIED`, `UNSUPPORTED`, `CONTRADICTED`, `EXPIRED_EVIDENCE`, `REQUIRES_HUMAN_REVIEW`).
- **M6 Smart Brand Repair Studio:** Evidence-cited replacement proposals, inline proposal editing, atomic repair application, and full manual editorial revisions (`POST .../revisions`) saving immutable versions and re-running verification.
- **M7 Human Review & Approval Gate:** Strict human-only sign-off enforcing `AI recommends. Evidence explains. Humans decide.`
- **M8 Immutable Version History & Hash-Chained Audit Ledger:** Version diffs plus cryptographically linked SHA-256 `AuditLog` verification.
- **M9 SHA-256 Approval Passports & Public-Safe Verifier:** HMAC-SHA256 signed certificates with an unauthenticated verifier (`POST /api/v1/passports/verify`) that detects post-approval content tampering without leaking private workspace records.
- **M10 Brand Intelligence Dashboard:** Workspace readiness KPIs, category breakdowns, channel analytics, and Evidence Vault health.
- **M11 Visual & Campaign Governance:** Pillow-based dominant color extraction & brand palette alignment, resolution checks, contrast checks, and campaign consistency tracking.

---

## 2. Quick Start (Local Development)

### Backend (FastAPI + Alembic + SQLite)
```powershell
cd backend
python -m pip install -r requirements.txt
python -m alembic upgrade head
python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

### Frontend (React 19 + TypeScript + Vite 8)
```powershell
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173`. Demo credentials (active only when `ENVIRONMENT != "production"` and `SEED_DEMO_DATA=True`):
- Admin: `sujan@veriqra.ai` / `Password123!`
- Brand Manager: `manager@veriqra.ai` / `Password123!`
- Content Creator: `creator@veriqra.ai` / `Password123!`
- Reviewer: `reviewer@veriqra.ai` / `Password123!`

### Docker Compose (PostgreSQL + Backend + Nginx Frontend)
```powershell
docker compose up --build -d
```
Frontend serves on `http://localhost:8080` and backend API on `http://localhost:8000`.

---

## 3. Automated Testing & Quality Commands

```powershell
# Backend integration & security tests
cd backend
python -m pytest tests -v

# Frontend unit/component tests, lint & production bundle
cd frontend
npm test
npm run lint
npm run build
```

---

## 4. AI/API Disclosure & Key Boundaries

- **Deterministic Verification:** ClaimGuard runs locally using `Rule Engine v1.0.0` (`ai_provider="none"`). User content is **not** transmitted to external LLM APIs, and no proprietary AI API keys are required to run or evaluate Veriqra AI.
- **Security & Limitations:** See [docs/SECURITY_AND_PRIVACY.md](docs/SECURITY_AND_PRIVACY.md) and [docs/KNOWN_LIMITATIONS.md](docs/KNOWN_LIMITATIONS.md).

---

## 5. Documentation Index

- [Project Audit (Stage 1)](docs/PROJECT_AUDIT.md)
- [Project Overview](docs/PROJECT_OVERVIEW.md)
- [System Architecture](docs/SYSTEM_ARCHITECTURE.md)
- [Hardening & Improvements](docs/HARDENING_AND_IMPROVEMENTS.md)
- [Technology & AI/API Disclosure](docs/TECHNOLOGY_DISCLOSURE.md)
- [Security & Privacy Architecture](docs/SECURITY_AND_PRIVACY.md)
- [SHA-256 Approval Passport Spec](docs/APPROVAL_PASSPORT.md)
- [Local Setup Guide](docs/LOCAL_SETUP.md)
- [Deployment Guide](docs/DEPLOYMENT_GUIDE.md)
- [Demo Walkthrough](docs/DEMO_WALKTHROUGH.md)
- [Testing & Verification Report](docs/TESTING_REPORT.md)
- [Individual Contributions](docs/INDIVIDUAL_CONTRIBUTIONS.md)
- [Known Limitations](docs/KNOWN_LIMITATIONS.md)
