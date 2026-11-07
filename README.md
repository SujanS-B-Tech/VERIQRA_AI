# Veriqra AI – Intelligence Behind Brand Integrity

> A professional, intelligent brand-governance platform that verifies digital content before publication.

**Developer:** Sujan S  
**Hackathon:** Inkloom AI – Round 2  
**Core Philosophy:** *AI recommends. Evidence explains. Humans decide.*

---

## 1. Project Overview

Veriqra AI is an enterprise-grade brand governance platform designed to protect brand equity across digital content. It acts as an automated yet human-supervised editorial firewall that validates:
- **Brand Identity & Consistency:** Tone, voice, values, and visual language.
- **Factual & Claim Accuracy:** Deterministic verification and citation of marketing claims.
- **Approved Terminology:** Enforcing trademarked terminology and preventing prohibited lexicon.
- **Content Quality & Accessibility:** Readability, contrast, semantics, and compliance.
- **Cryptographic Trust:** SHA-256 Approval Passports for immutability.

---

## 2. Technology Stack

### Frontend
- **Framework:** React 19 / Vite
- **Language:** TypeScript
- **Styling:** Tailwind CSS (Enterprise Brand Palette: Forest Green, Deep Charcoal, Warm Ivory, Subtle Copper)
- **Icons:** Lucide React
- **Visualization:** Recharts (configured for upcoming modules)

### Backend
- **Runtime & Framework:** Python 3.14 / FastAPI
- **Data Layer:** SQLAlchemy 2.0 ORM
- **Data Validation:** Pydantic v2 & Pydantic-Settings
- **Security & Cryptography:** Passlib, Bcrypt, Python-Jose, Cryptography, SHA-256
- **Server:** Uvicorn ASGI

### Database Architecture
- **Primary / Production:** PostgreSQL with `pgvector`
- **Development / Fallback:** SQLite with WAL mode for zero-configuration local execution and automated unit testing

---

## 3. Architecture & Monorepo Structure

```text
CODENEXES/
├── .gitignore
├── README.md
├── docs/
│   └── ARCHITECTURE.md
├── backend/
│   ├── app/
│   │   ├── api/
│   │   │   ├── v1/
│   │   │   │   ├── api.py           # V1 API router aggregation
│   │   │   │   └── endpoints/
│   │   │   │       └── health.py    # Health check, diagnostics, DB probe
│   │   │   ├── deps.py              # Dependency injection
│   │   │   └── errors.py            # Centralized exception handling & responses
│   │   ├── core/
│   │   │   ├── config.py            # Pydantic BaseSettings (.env loading)
│   │   │   ├── database.py          # SQLAlchemy engine, session maker, base model
│   │   │   └── security.py          # Hashing & cryptographic utils
│   │   ├── models/
│   │   │   └── base.py              # Common UUID & timestamp mixins
│   │   ├── schemas/
│   │   │   └── health.py            # Pydantic schema validation
│   │   ├── services/                # Business logic
│   │   └── main.py                  # FastAPI application entrypoint & CORS
│   ├── tests/
│   │   ├── conftest.py              # Test client fixtures
│   │   └── test_health.py           # Health check & error handling tests
│   ├── .env.example
│   ├── requirements.txt
│   └── pyproject.toml
└── frontend/
    ├── src/
    │   ├── components/
    │   │   ├── layout/              # Sidebar, TopBar, AppLayout
    │   │   └── ui/                  # Reusable enterprise UI primitives
    │   ├── pages/
    │   │   └── FoundationDashboard.tsx
    │   ├── services/
    │   │   └── api.ts               # Axios/Fetch client with interceptors
    │   ├── types/
    │   │   └── api.ts               # TypeScript API models
    │   ├── App.tsx
    │   ├── index.css                # Brand tokens & Tailwind CSS
    │   └── main.tsx
    ├── .env.example
    ├── package.json
    ├── tailwind.config.js
    ├── tsconfig.json
    └── vite.config.ts
```

---

## 4. Setup & Running Instructions

### Backend Setup

1. **Navigate to the backend directory:**
   ```powershell
   cd backend
   ```

2. **Configure environment variables:**
   ```powershell
   cp .env.example .env
   ```
   *Note: By default, `DATABASE_URL` is set to SQLite for immediate local execution. To connect to PostgreSQL, update `DATABASE_URL` in `.env` (e.g., `postgresql+psycopg2://user:password@localhost:5432/veriqra_db`).*

3. **Install dependencies:**
   ```powershell
   pip install -r requirements.txt
   ```

4. **Run the backend development server:**
   ```powershell
   uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
   ```
   - **Interactive API Documentation:** [http://127.0.0.1:8000/docs](http://127.0.0.1:8000/docs)
   - **Health Check Endpoint:** [http://127.0.0.1:8000/api/v1/health](http://127.0.0.1:8000/api/v1/health)

5. **Run backend automated tests:**
   ```powershell
   pytest tests -v
   ```

---

### Frontend Setup

1. **Navigate to the frontend directory:**
   ```powershell
   cd frontend
   ```

2. **Configure environment variables:**
   ```powershell
   cp .env.example .env
   ```

3. **Install dependencies:**
   ```powershell
   npm install
   ```

4. **Run the frontend development server:**
   ```powershell
   npm run dev
   ```
   - **Application Dashboard:** [http://localhost:5173](http://localhost:5173)

---

## 5. Development Roadmap (Sequential Modules)

- [x] **Module 1: Project Foundation and Architecture** (Completed)
- [x] **Module 2: Authentication and User Management** (Completed)
- [x] **Module 3: Brand Workspace and Guideline Management** (Completed)
- [x] **Module 4: Content Submission and Document Processing** (Completed)
- [ ] **Module 5: ClaimGuard AI Verification Engine** (Next)
- [ ] **Module 6: Smart Brand Repair**
- [ ] **Module 7: Human Review and Approval Workflow**
- [ ] **Module 8: Version History and Audit Logs**
- [ ] **Module 9: SHA-256 Approval Passport**
- [ ] **Module 10: Brand Intelligence Dashboard**
- [ ] **Module 11: Advanced Visual and Campaign Governance**

