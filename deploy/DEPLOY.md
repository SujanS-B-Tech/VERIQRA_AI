# Veriqra AI - Production Deployment Guide

**Target:** Render free tier (Web Service + Managed Postgres)
**Deployed by:** You (via your own Render account)
**Prepared by:** Claude Agent

## Architecture Overview

| Service | Type | Runtime | Cost |
|---------|------|---------|------|
| Backend API (FastAPI) | Render Web Service | Docker | Free tier |
| Frontend (React + Vite) | Render Web Service | Docker + Nginx | Free tier |
| Database (PostgreSQL 16) | Render Managed DB | Postgres | Free tier |

Free tier notes:
- Services spin down after ~15 min of inactivity (cold start ~30-60s)
- 512 MB RAM limit per service
- Postgres free tier: 1 GB storage, shared resources

---

## Files Created for Deployment

```
deploy/
├── render.yaml                  # Render Blueprint (one-click infra)
└── DEPLOY.md                    # This guide

backend/
├── Dockerfile.production        # Multi-stage production Dockerfile
└── .env                         # (create from backend.env.production)

frontend/
├── Dockerfile.production        # Production Dockerfile (Vite build + Nginx)
├── nginx.conf                   # Nginx config for production
└── .env.production              # (create from frontend.env.production)
```

---

## Prerequisites

1. **Render account** — create at https://render.com (free)
2. **GitHub account** — your code should be pushed to a GitHub repo
3. **Python 3.12+** and **Node.js 20+** (only needed if testing locally)

---

## Step 1: Push Code to GitHub

```bash
# From D:\PROJECTS\Projects\Veriqra AI\VERIQRA_AI\
git init
git add .
git commit -m "Initial Veriqra AI production-ready commit"
git remote add origin https://github.com/YOUR-USERNAME/veriqra-ai.git
git push -u origin main
```

---

## Step 2: Create Render Backend Service

### Option A: Render Blueprint (Recommended — one click)

1. Log in to Render dashboard
2. Go to **Blueprints** → **New Blueprint Instance**
3. Connect your GitHub repo
4. Render will detect `deploy/render.yaml` and propose:
   - `veriqra-backend` (Web Service, Docker)
   - `veriqra-db` (Managed Postgres)
5. Click **Create Web Service** and **Create Database**

### Option B: Manual Service Creation

1. **Create Postgres Database:**
   - Dashboard → New → PostgreSQL
   - Name: `veriqra-db`
   - Plan: Free
   - Region: Oregon (same as backend)

2. **Create Backend Web Service:**
   - Dashboard → New → Web Service
   - Connect GitHub repo
   - Runtime: Docker
   - Dockerfile path: `backend/Dockerfile.production`
   - Name: `veriqra-backend`
   - Plan: Free
   - Region: Oregon
   - Health check path: `/api/v1/health/ready`

3. **Add Environment Variables** in Render dashboard (Backend → Environment):
   | Key | Value |
   |-----|-------|
   | `DATABASE_URL` | Auto-populated from `veriqra-db` |
   | `ENVIRONMENT` | `production` |
   | `DEBUG` | `false` |
   | `SECRET_KEY` | Generate: `python -c "import secrets; print(secrets.token_urlsafe(32))"` |
   | `BACKEND_CORS_ORIGINS` | `["https://veriqra-ai.onrender.com"]` (update with your actual frontend URL) |
   | `SEED_DEMO_DATA` | `false` |

4. Wait for deploy. Check logs for `Alembic upgrade head` success and uvicorn starting.

---

## Step 3: Create Render Frontend Service

1. Dashboard → New → Web Service
2. Connect GitHub repo
3. Runtime: Docker
4. Dockerfile path: `frontend/Dockerfile.production`
5. Name: `veriqra-frontend`
6. Plan: Free
7. Region: Oregon
8. Environment Variables:
   | Key | Value |
   |-----|-------|
   | `VITE_API_URL` | `https://veriqra-backend.onrender.com` (your actual backend URL) |

9. Click **Create Web Service**

---

## Step 4: Wire Frontend → Backend

After both services deploy:

1. Get your backend URL from Render: `https://veriqra-backend.onrender.com`
2. Update `frontend/.env.production`:
   ```
   VITE_API_URL=https://veriqra-backend.onrender.com
   ```
3. Update `backend/.env` CORS:
   ```
   BACKEND_CORS_ORIGINS=["https://veriqra-frontend.onrender.com"]
   ```
4. Redeploy both services on Render (trigger new deploy)

---

## Step 5: Verify Deployment

1. Open `https://veriqra-frontend.onrender.com`
2. Check browser console — no red errors
3. Visit `https://veriqra-backend.onrender.com/api/v1/health` — should return JSON
4. Visit `https://veriqra-backend.onrender.com/docs` — Swagger UI (if DEBUG=true)

---

## Step 6: Production Security Checklist

- [ ] `SECRET_KEY` is ≥ 32 random characters (not the dev default)
- [ ] `DEBUG=false` in production env
- [ ] `SEED_DEMO_DATA=false` in production env
- [ ] `BACKEND_CORS_ORIGINS` contains only your frontend domain (no wildcards)
- [ ] Dockerfiles use non-root considerations (python:3.12-slim base)
- [ ] Upload directories exist (`mkdir -p uploads/`)
- [ ] Alembic migrations run on startup

---

## Best Deployment Practices for Veriqra AI

### 1. Use Docker for Consistency
The provided `Dockerfile.production` ensures your local dev environment matches production exactly. Never deploy raw source without Docker.

### 2. Render Blueprint for Repeatable Infra
`render.yaml` defines both services and the database as code. If you need to recreate the environment, re-apply the blueprint instead of clicking through the UI manually.

### 3. Cold-Start Mitigation (Free Tier)
Render free services sleep after inactivity. To keep your demo responsive:
- Use **cron-job.org** or **UptimeRobot** to ping `https://veriqra-backend.onrender.com/api/v1/health/ready` every 10 minutes
- This prevents cold starts during client demos

### 4. Database Migrations on Deploy
The backend `CMD` runs `alembic upgrade head` before starting uvicorn, so schema updates happen automatically on each deploy. No manual migration step needed.

### 5. File Uploads in Production
Uploads are written to `/app/uploads/` inside the container. On Render free tier, this is ephemeral (lost on redeploy/restart). For persistent uploads:
- Upgrade to a paid Render plan with persistent disk, OR
- Integrate S3/Cloudflare R2 for document storage

### 6. Custom Domain + SSL
Render provides automatic HTTPS on `*.onrender.com` domains. For a custom domain:
- Add domain in Render dashboard
- Configure DNS CNAME to your Render service
- SSL is auto-provisioned by Render

### 7. Monitoring & Logs
- Render dashboard → Service → Logs for real-time streaming
- Set up alert on `/api/v1/health/ready` endpoint via UptimeRobot (free)

---

## Troubleshooting

| Issue | Fix |
|-------|-----|
| Build fails: `npm ci` missing lockfile | Commit `package-lock.json` to Git |
| Backend crashes: SECRET_KEY too short | Set `SECRET_KEY` ≥ 32 chars in Render env |
| CORS error in browser | Add frontend URL to `BACKEND_CORS_ORIGINS` |
| Health check fails | Ensure `alembic upgrade head` runs before uvicorn |
| Blank screen after deploy | Check browser console; ensure `VITE_API_URL` matches backend URL |
| Postgres connection refused | Verify `veriqra-db` is in same region as backend |

---

## Alternative Deployment Options

If Render free tier limitations become restrictive:

| Platform | Best For | Notes |
|----------|----------|-------|
| **Railway** | Easy Docker deploy | $5 trial credit, good DX, auto-deploys |
| **Fly.io** | Global edge deployment | Docker-native, generous free allowance |
| **Vercel + Render split** | Best frontend perf | Frontend on Vercel (edge CDN), Backend on Render |
| **Docker VPS (Hetzner/DO $5/mo)** | Lowest cost long-term | You manage server, docker-compose + Caddy/Nginx |

---

## Support

If deployment fails, share:
1. Render service logs (Backend and Frontend)
2. Your backend URL
3. Browser console errors

Then I can help debug the specific issue.
