# Veriqra AI — End-to-End Product Demo Walkthrough

This 3-to-5 minute walkthrough demonstrates the full brand governance lifecycle in **Veriqra AI (PHILPZO)**.

## Step 1: Architecture & Health Overview (Unauthenticated View)

1. Open `http://localhost:5173` on the **M1 Foundation** dashboard.
2. Observe:
   - Live FastAPI health & SQLite/PostgreSQL connectivity badge.
   - All 11 active governance modules (`M1` through `M11`).
   - Product attribution (**PHILPZO**, **Sujan S**) and core philosophy: *"AI recommends. Evidence explains. Humans decide."*

## Step 2: Brand Evidence Vault (`M3 Brand Vault`)

1. Click **Sign In** and use **Platform Admin (`sujan@veriqra.ai`)** or **Brand Manager (`manager@veriqra.ai`)**.
2. Open **Workspaces** and select **AcuHealth Biopharma** (`acuhealth-biopharma`).
3. Review:
   - Active **Approved Facts** with clinical citations, responsible owners, and expiration dates vs. **Expired Facts**.
   - **Terminology Rules** (`prohibited_word`, `approved_term`, `required_phrase`).
   - **Mandatory Disclaimers** scoped by channel (`website`, `advertising`, etc.).

## Step 3: Content Ingestion & ClaimGuard Verification (`M4 Ingestion` & `M5 ClaimGuard`)

1. Navigate to **Content Ingestion** and submit a draft containing:
   - One verified clinical claim matching an active Approved Fact.
   - One contradicted percentage (e.g., modifying `18%` to `45%`) or prohibited word.
   - One unsupported exaggerated percentage claim (`"Boosts outcomes by 95% overnight"`).
2. Navigate to **ClaimGuard** and run **Run Verification**.
3. Review:
   - Explicit `Rule Engine v1.0.0` + `AI: none` provenance badge.
   - Color-coded `ClaimClassification` badges (`VERIFIED`, `CONTRADICTED`, `EXPIRED_EVIDENCE`, `UNSUPPORTED`, `REQUIRES_HUMAN_REVIEW`) alongside cited evidence sources.

## Step 4: Smart Brand Repair & Manual Editorial Revision (`M6 Smart Repair`)

1. Open **Smart Brand Repair**, click **Generate Proposals**.
2. Click **Edit** on a proposal to customize the repair snippet inline, click **Save & Accept**, or open **Manual Revision Editor** to revise copy directly and click **Save as New Version & Re-verify**.
3. Re-verification recalculates compliance without ever auto-approving content.

## Step 5: Human Reviewer Sign-Off, Hash-Chained Audit & Passport Issuance (`M7`–`M9`)

1. Queue the submission to **Human Review & Approval** (`reviewer@veriqra.ai` or admin).
2. Approve with human decision notes and passport issuance enabled.
3. Open **Version History & Audit Ledger** to view the unified version diff and verify the **SHA-256 hash chain** (`Audit Chain: INTACT`).
4. Open **Approval Passports** and copy the issued `passport_number`.

## Step 6: Public-Safe Tamper Detection (`M9 Public Verifier`)

1. Sign out (which calls `POST /api/v1/auth/logout` and revokes the JWT `jti` on the backend).
2. Open **Approval Passports** while unauthenticated.
3. Paste the `passport_number` + approved text -> verify **Status = VALID**, **HMAC Authentic: YES**, and **Supplied Text Match: MATCH**.
4. Change one word or digit in the text box and re-verify -> observe **Supplied Text Match: TAMPERED / MISMATCH** without exposing any internal workspace or user IDs.

## Optional Highlights (`M10` & `M11`)

- **Brand Intelligence (`M10`):** View compliance trend charts, pass rate %, and Fact Vault health.
- **Visual Governance (`M11`):** Inspect dominant palette hex matching and campaign channel consistency.
