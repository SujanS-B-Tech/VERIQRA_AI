# Veriqra AI – Architectural Specification

## 1. System Vision & Philosophy

**Veriqra AI** is built upon a fundamental architectural axiom:
> **"AI recommends. Evidence explains. Humans decide."**

Rather than allowing unmonitored automated publishing, Veriqra acts as a deterministic brand gatekeeper. Every digital asset (copy, marketing claims, campaign imagery, corporate communications) must be parsed, verified against approved brand guidelines and factual citations, and validated by designated human stakeholders before obtaining a cryptographically signed **SHA-256 Approval Passport**.

---

## 2. High-Level System Architecture

```text
+-----------------------------------------------------------------------------------+
|                                 CLIENT TIER                                       |
|  React 19 + TypeScript + Vite + Tailwind CSS (Forest Green, Charcoal, Ivory, Copper)|
|                                                                                   |
|  - Layout Shell & Workspace Context                                               |
|  - Real-time Health & Readiness Monitors                                          |
|  - Human Review & Approval Workspace (Modules 2-11)                                |
+-----------------------------------------------------------------------------------+
                                         │
                                         ▼ HTTPS / REST / WebSockets
+-----------------------------------------------------------------------------------+
|                                FASTAPI BACKEND                                     |
|                                                                                   |
|  +-----------------------------------------------------------------------------+  |
|  | Middleware: CORS, Security Headers, Centralized Error Handling, Logging     |  |
|  +-----------------------------------------------------------------------------+  |
|  | Routers: /api/v1/health (Module 1)                                          |  |
|  | Future: /auth, /workspaces, /documents, /verify, /repair, /passport         |  |
|  +-----------------------------------------------------------------------------+  |
|  | Core Services:                                                              |  |
|  | - Pydantic Configuration & Environment Management                           |  |
|  | - Database Connection Pool & Failover Resilience                           |  |
|  | - SHA-256 Fingerprint Generator                                            |  |
|  +-----------------------------------------------------------------------------+  |
+-----------------------------------------------------------------------------------+
                                         │
                                         ▼ SQLAlchemy 2.0 ORM
+-----------------------------------------------------------------------------------+
|                                 DATA PERSISTENCE                                  |
|                                                                                   |
|  - Primary / Production: PostgreSQL with pgvector (vector search for guidelines)  |
|  - Development / Fallback: SQLite with WAL mode enabled                           |
|  - Audit Log & Immutable Passport Ledger                                          |
+-----------------------------------------------------------------------------------+
```

---

## 3. Module 1: Foundational Architecture Design

Module 1 sets up the core infrastructure to ensure future modules are built on a solid foundation:

### 3.1 Backend Design Principles
1. **Centralized Configuration:** Managed strictly via `backend/app/core/config.py` using `pydantic-settings`. No raw `os.environ.get()` calls in business logic.
2. **Resilient Data Layer:** `backend/app/core/database.py` isolates engine creation, session lifecycles, and health checks. If PostgreSQL is configured, it checks live connectivity; if not yet provisioned, it seamlessly allows local SQLite development without throwing unhandled exceptions.
3. **Structured API Error Handling:** Custom exceptions (`AppException`, `DatabaseConnectionError`, `ResourceNotFoundError`) inherit from a unified base and yield consistent JSON error responses (`{ "success": false, "error": { "code": "...", "message": "...", "details": ... } }`).
4. **Health & Diagnostic Probing:** `/api/v1/health` provides comprehensive heartbeat diagnostics (API status, DB connectivity latency, system timestamps, environment info).

### 3.2 Frontend Design Principles
1. **Veriqra Brand Design Tokens:**
   - Primary: Forest Green (`#183B2B`, `#255D44`, `#0B2017`)
   - Surface / Contrast: Deep Charcoal (`#0F1412`, `#161D1A`, `#232C28`)
   - Light Accents & Neutral: Warm Ivory (`#FBF9F4`, `#F3EFE6`, `#EDE8DC`)
   - Highlights & Status: Subtle Copper (`#C87D55`, `#DC8E65`)
2. **Unified API Client:** `frontend/src/services/api.ts` provides typed API wrappers, base URL resolution, timeout controls, and unified error parsing.
3. **Component Modularity:** Strict separation of Layout components (`AppLayout`, `Sidebar`, `TopBar`) and reusable UI atoms (`Button`, `Card`, `Badge`, `StatusIndicator`).

