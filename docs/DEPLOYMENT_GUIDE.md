# Veriqra AI — Deployment Guide

## Option 1: Docker Compose Stack (PostgreSQL + FastAPI + Nginx SPA)

The repository includes production-oriented Docker definitions at the workspace root (`docker-compose.yml`, `backend/Dockerfile`, `frontend/Dockerfile`, `frontend/nginx.conf`).

```powershell
# Build and start PostgreSQL 16, Alembic-migrated FastAPI backend, and Nginx SPA
docker compose up --build -d

# Check container health
docker compose ps
```

- **Frontend (Nginx):** `http://localhost:8080` (proxies `/api/` internally to `backend:8000`).
- **Backend API & Docs:** `http://localhost:8000/api/v1/health` and `http://localhost:8000/docs`.
- **Automatic Migrations:** `backend/Dockerfile` executes `alembic upgrade head` prior to starting `uvicorn app.main:app --host 0.0.0.0 --port 8000`.

### Production Environment Checklist

Before deploying outside localhost (`ENVIRONMENT=production`), override **all** defaults in your environment or `.env`:

1. `ENVIRONMENT=production` and `DEBUG=False` (startup aborts if `DEBUG=True`).
2. `SECRET_KEY` set to a cryptographically random value of at least 32 characters (never the development secret).
3. `SEED_DEMO_DATA=False` (automatically forced `False` in production mode).
4. `DATABASE_URL` pointed at a managed PostgreSQL instance with backups enabled.
5. `BACKEND_CORS_ORIGINS` restricted strictly to your production HTTPS frontend domain(s).
6. Terminate TLS/HTTPS in front of Nginx/Uvicorn via a reverse proxy or managed platform ingress.

## Option 2: Managed Cloud Deployment (Render / Railway / Fly.io)

- **Backend Service:** Root directory `backend`, build command `pip install -r requirements.txt`, pre-deploy/release command `alembic upgrade head`, start command `uvicorn app.main:app --host 0.0.0.0 --port $PORT`.
- **Frontend Static Site / Container:** Root directory `frontend`, build `npm ci && npm run build`, serve `dist/` with SPA fallback (`index.html`) and set `VITE_API_URL` to your deployed HTTPS backend origin.

> **Honesty Note:** As of this release build, the application is verified locally via Python/Uvicorn, Vite, Vitest, Alembic, and pytest; it has not been published to a public cloud URL unless separately deployed by the operator.
