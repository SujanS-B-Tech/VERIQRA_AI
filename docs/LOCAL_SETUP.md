# Veriqra AI — Local Setup & Developer Runbook

## Prerequisites

- **Python:** 3.12+ (verified locally on Python 3.14.3)
- **Node.js & npm:** Node 20+ (verified locally on Node v26.14.0 / npm 12.2.0)

## 1. Backend Setup (FastAPI + Alembic + SQLite)

```powershell
cd backend
python -m pip install -r requirements.txt

# Copy environment template if creating a custom .env
Copy-Item .env.example .env

# Run database schema migrations
python -m alembic upgrade head

# (Optional) Explicitly seed demo accounts & workspaces into local dev DB
python scripts/seed_demo.py

# Start backend API server
python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

- Health Check: `http://127.0.0.1:8000/api/v1/health`
- Interactive Swagger UI: `http://127.0.0.1:8000/docs`

## 2. Frontend Setup (React 19 + Vite 8 + Tailwind)

```powershell
cd frontend
npm install
npm run dev
```

- Web UI: `http://localhost:5173` (`vite.config.ts` proxies `/api/*` directly to `http://127.0.0.1:8000`).

## 3. Running Automated Tests & Quality Checks

```powershell
# Backend suite (pytest)
cd backend
python -m pytest tests -v

# Frontend suite (Vitest + TypeScript + oxlint)
cd frontend
npm test
npm run lint
npm run build
```

## 4. Seeded Demo Accounts (Development Mode Only)

| Role | Email | Password |
|---|---|---|
| Platform Admin | `sujan@veriqra.ai` | `Password123!` |
| Brand Manager | `manager@veriqra.ai` | `Password123!` |
| Content Creator | `creator@veriqra.ai` | `Password123!` |
| Reviewer | `reviewer@veriqra.ai` | `Password123!` |

*(Seeded only when `SEED_DEMO_DATA=True` and `ENVIRONMENT != "production"`, or via `python scripts/seed_demo.py`.)*
