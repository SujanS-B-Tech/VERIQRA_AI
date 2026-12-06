# Veriqra AI — Architectural Specification

**Parent Company:** PHILPZO — *THINK BEYOND. CREATE BEYOND.*  
**Product Identity:** Veriqra AI — *Intelligence Behind Brand Integrity.*  
**Core Axiom:** *"AI recommends. Evidence explains. Humans decide."*

---

## 1. System Vision & Governance Model

Veriqra AI acts as a deterministic brand governance gatekeeper before digital content is published. Every submitted asset (marketing copy, press releases, product packaging text, PDFs, DOCX documents, or creative images) is fingerprinted with SHA-256, decomposed into discrete structural segments, and governed within isolated brand workspaces backed by versioned guidelines, approved factual citations, terminology rules, and mandatory disclaimers.

---

## 2. High-Level System Architecture

```text
+-----------------------------------------------------------------------------------+
|                                 CLIENT TIER                                       |
|  React 19 + TypeScript + Vite + Tailwind CSS                                      |
|  Brand Palette: Forest Green, Deep Charcoal, Warm Ivory, Subtle Copper            |
|                                                                                   |
|  - Responsive AppLayout (Mobile Drawer + Desktop Sidebar + TopBar Diagnostics)    |
|  - Module 1: Platform Foundation & Interactive Diagnostics Console                |
|  - Module 2: Authentication, Profile & 4-Tier RBAC Management                     |
|  - Module 3: Brand Workspaces, Evidence Vault, Lexicon, Assets & Team Access      |
|  - Module 4: Multi-Format Content Ingestion, Segmentation & Protected Downloads   |
+-----------------------------------------------------------------------------------+
                                         │
                                         ▼ HTTPS / REST (Bearer JWT)
+-----------------------------------------------------------------------------------+
|                                FASTAPI BACKEND                                    |
|                                                                                   |
|  +-----------------------------------------------------------------------------+  |
|  | Middleware: Strict CORS, Security Headers (nosniff, DENY, Referrer-Policy), |  |
|  |             Request Timing (X-Process-Time-Ms), Centralized Error Handling  |  |
|  +-----------------------------------------------------------------------------+  |
|  | V1 Routers (/api/v1):                                                       |  |
|  | - /health       (Diagnostics, DB latency probe, readiness probe)            |  |
|  | - /auth         (Register, Login, Profile, Admin User & Role Management)    |  |
|  | - /workspaces   (Tenants, Members, Guidelines, Facts, Terms, Disclaimers,   |  |
|  |                  Authenticated Brand Asset Upload & Download)               |  |
|  | - /workspaces/{id}/submissions (Text, File Upload, Retry, Segments,         |  |
|  |                                 Authenticated Source Download)              |  |
|  +-----------------------------------------------------------------------------+  |
|  | Core Services & Utilities:                                                  |  |
|  | - config.py: Pydantic-Settings with production SECRET_KEY & DEBUG guards    |  |
|  | - security.py: Bcrypt (rounds=12), HS256 JWT, SHA-256 fingerprinting        |  |
|  | - files.py: Bounded chunked upload reading, filename sanitization, commonpath |  |
|  | - document_parser.py: PyMuPDF, pypdf fallback, python-docx, Pillow/OCR      |  |
|  +-----------------------------------------------------------------------------+  |
+-----------------------------------------------------------------------------------+
                                         │
                                         ▼ SQLAlchemy 2.0 ORM
+-----------------------------------------------------------------------------------+
|                                 DATA PERSISTENCE                                  |
|                                                                                   |
|  - Production: PostgreSQL (pool_pre_ping, connection pooling)                     |
|  - Development / Testing: SQLite (WAL mode, foreign_keys=ON, busy_timeout=5000)   |
|  - Protected Disk Storage: uploads/submissions/ & uploads/workspaces/             |
+-----------------------------------------------------------------------------------+
```

---

## 3. Implemented Modules (Modules 1–11)

### 3.1 Module 1: Platform Foundation & Diagnostics
- Centralized configuration via `backend/app/core/config.py` with fail-fast validation when `ENVIRONMENT="production"`.
- Unified JSON error envelope (`{ "success": false, "error": { "code", "message", "details", "timestamp" } }`) using `jsonable_encoder` for safe Pydantic validation serialization.
- `/api/v1/health` and `/api/v1/health/ready` probes measuring live DB query latency.

### 3.2 Module 2: Authentication & 4-Tier RBAC
- Passwords hashed with `bcrypt` (12 salt rounds); JWT access tokens signed with `HS256`.
- Four governance roles: `admin`, `brand_manager`, `content_creator`, `reviewer`.
- Public registration strictly blocks `admin` and `brand_manager` self-assignment.
- Administrators are blocked from self-demotion or self-deactivation to prevent lockout.
- `/api/v1/auth/*` responses include `Cache-Control: no-store`.

### 3.3 Module 3: Brand Workspace & Guideline Management
- Strict workspace boundary isolation via `check_user_workspace_access` plus `workspace_id` ownership verification on every child resource (`BrandGuideline`, `ApprovedFact`, `TerminologyRule`, `Disclaimer`, `BrandAsset`).
- Expiration-aware `ApprovedFact.is_currently_valid()` safely normalizes naive and UTC-aware datetimes.
- Eager loading (`selectinload` / `joinedload`) prevents N+1 query amplification across workspace and member listings.
- Uploaded brand assets are stored outside public static mounts and served exclusively through authenticated `/api/v1/workspaces/{workspace_id}/assets/{asset_id}/download`.

### 3.4 Module 4: Content Submission & Multi-Format Ingestion
- Supports direct text copy and file uploads (`.pdf`, `.docx`, `.txt`, `.md`, `.png`, `.jpg`, `.jpeg`, `.webp`).
- Uploads undergo extension allowlisting, bounded-chunk size enforcement (`MAX_SUBMISSION_FILE_SIZE`), filename sanitization, `os.path.commonpath` traversal checks, and SHA-256 fingerprinting.
- `document_parser.py` extracts page-indexed and structurally classified `ContentSegment` records (`heading`, `paragraph`, `list_item`, `table_row`, `disclaimer`, `visual_metadata`).

---

## 4. Governance, Verification & Certification Engine (Modules 5–11)

- **Module 5 — ClaimGuard AI (`claimguard_service.py`):** Evaluates segmented submissions against active `TerminologyRule`s, channel-matched `Disclaimer`s, verified non-expired `ApprovedFact`s (numeric & claim alignment), and `GuidelineRule`s, producing scored `VerificationRun` and `VerificationFinding` records linked to `evidence_snapshot_hash`.
- **Module 6 — Smart Brand Repair (`repair_service.py`):** Generates evidence-backed `RepairSuggestion` proposals, tracks human accept/reject decisions, and applies accepted repairs atomically with re-segmentation, SHA-256 recomputation, version snapshots, and automatic re-verification.
- **Module 7 — Human Review & Approval (`review_service.py`):** Enforces human-only approval/rejection authority (`reviewer`, `brand_manager`, `admin`) via `ReviewDecision` records.
- **Module 8 — Version History & Audit Logs (`audit_service.py`):** Captures immutable `SubmissionVersion` snapshots with unified diffs (`difflib`) and maintains a SHA-256 hash-chained `AuditLog` ledger with integrity verification.
- **Module 9 — SHA-256 Approval Passport (`passport_service.py`):** Issues tamper-evident `ApprovalPassport` certificates binding content SHA-256, evidence snapshot hash, and HMAC-SHA256 signature, with live integrity verification and revocation.
- **Module 10 — Brand Intelligence (`intelligence_service.py`):** Computes live compliance score averages, category/severity distributions, channel readiness, and fact-vault health directly from database records.
- **Module 11 — Visual & Campaign Governance (`visual_governance_service.py`):** Analyzes creative image dominant colors, RGB Euclidean brand palette alignment, resolution, and WCAG luminance contrast alongside cross-channel campaign aggregation.
