# Veriqra AI — Client Presentation & Real-Data Guide

**Live URLs**
- Frontend (main app): https://veriqra-frontend.onrender.com
- Backend health: https://veriqra-backend.onrender.com/api/v1/health
- API docs: https://veriqra-backend.onrender.com/docs

Demo logins — password for all: `Password123!`
- Admin: sujan@veriqra.ai
- Brand Manager: manager@veriqra.ai
- Content Creator: creator@veriqra.ai
- Reviewer: reviewer@veriqra.ai

---

## 5-Minute Client Demo Script

### 1. Open the app (1 min)
Show the Foundation Dashboard — explain: "11 modules, all live. This is the enterprise brand governance control center."

### 2. Create a Workspace (2 min) — as Brand Manager
1. Log in as manager@veriqra.ai
2. Go to **Workspaces → Create Workspace**
3. Name it with the client's company/brand, add industry
4. Add team members by email with roles

### 3. Feed real brand rules (2 min)
Inside the workspace, add:
- **Guidelines** — brand voice rules (e.g. "Never use superlatives without evidence")
- **Approved Facts** — verified claims the AI can check against
- **Terminology** — do/don't words
- **Disclaimers** — required legal text
- **Assets** — logo, colors (Visual Governance)

### 4. Submit real content (2 min)
1. Log in as creator@veriqra.ai
2. **Content Submission → Upload** a real PDF/DOCX or paste text
3. Run **ClaimGuard verification**

### 5. Show the result (1 min)
- Claim results with evidence
- Smart Repair suggestions
- Submit for review → approve as reviewer

### 6. Issue Approval Passport (1 min)
- Shows the SHA-256 certificate — "tamper-evident proof this content was approved"

---

## How to Feed Real Data (Client Checklist)

Ask the client for these 5 things to go live (takes ~30 minutes total):

| # | Data needed | Format | Who provides |
|---|-------------|--------|--------------|
| 1 | Company/brand name + industry | Text | Marketing head |
| 2 | Brand guidelines document | PDF/DOCX | Brand team |
| 3 | Approved claims/facts list | Excel/Word | Medical/Regulatory |
| 4 | Required disclaimers | Word | Legal |
| 5 | Team emails + roles | List | Admin |

Then you (or the client) enter each into **Workspaces → [tabs: Guidelines / Facts / Terms / Disclaimers / Assets / Team]**.

**Supported uploads:** PDF, DOCX, TXT, MD, PNG, JPG, WEBP (max 20 MB per file).

---

## What to say about the deployment

- "Hosted securely on Render cloud with a managed PostgreSQL database."
- "HTTPS enabled by default. Role-based access for Admin, Brand Manager, Creator, Reviewer."
- "Free tier services sleep when idle — first load after idle may take ~30s. For production we recommend the Starter plan ($7/mo backend) for always-on + persistent uploads."
- "Every approved document gets a SHA-256 Approval Passport — cryptographic proof of approval."

## If the screen is blank/slow during demo
Wait 30–60 seconds and refresh (free-tier wake-up). Have this PDF/screenshot backup ready.

## Files for you
- Presentation builder script: `outputs/build-deck.js` (8-slide deck, Veriqra dark theme) — run `node build-deck.js` locally to generate `Veriqra_AI_Client_Presentation.pptx`
- Deploy config: `deploy/render.yaml`
