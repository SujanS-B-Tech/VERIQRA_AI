# Veriqra AI — Project Overview

**Product Identity:** Veriqra AI — *Intelligence Behind Brand Integrity*  
**Parent Organization:** PHILPZO (*THINK BEYOND. CREATE BEYOND.*)  
**Primary Contributor:** Sujan S (under PHILPZO, subject to contributor and IP verification)  
**Core Governance Philosophy:** *AI recommends. Evidence explains. Humans decide.*

## Executive Summary

Veriqra AI is a pre-publication brand governance, factual claim verification, and cryptographic approval platform. Rather than allowing generative copy or unverified marketing text to reach publication channels unchecked, organizations manage a canonical Brand Evidence Vault (guidelines, verified/expiring clinical or product facts, terminology rules, mandatory disclaimers, and visual brand assets) and run every campaign draft or uploaded document through an explainable, traceable verification and human sign-off pipeline.

## Key Capabilities Across Modules 1–11

1. **M1 — Foundation & Health Telemetry:** Environment-validated configuration, database readiness probes, and structured error handling.
2. **M2 — Authentication, RBAC & Session Revocation:** `bcrypt` password hashing, signed JWTs with unique `jti` identifiers, `POST /api/v1/auth/logout` token denylist revocation, sliding-window failed-login rate limiting, and role checks (`admin`, `brand_manager`, `reviewer`, `content_creator`).
3. **M3 — Brand Evidence Vault:** Multi-tenant workspaces (`acuhealth-biopharma`, `ecosphere-goods` demo fixtures or custom workspaces), guideline rules, dated/owner-attributed Approved Facts, terminology constraints (`prohibited_word`, `preferred_spelling`, `approved_term`, `required_phrase`), channel-aware disclaimers, and validated brand assets.
4. **M4 — Content Ingestion & Segmentation:** Direct text entry plus server-side parsing of `.txt`, `.pdf` (PyMuPDF / pypdf), `.docx` (python-docx), and image uploads (Pillow metadata extraction) decomposed into indexed `ContentSegment` blocks with canonical SHA-256 content hashes.
5. **M5 — ClaimGuard Verification Engine:** Deterministic cross-referencing of submitted segments against active vs. expired facts, numeric percentage contradictions, terminology rules, guideline constraints, and channel disclaimers, producing explicit `ClaimClassification` states (`VERIFIED`, `UNSUPPORTED`, `CONTRADICTED`, `EXPIRED_EVIDENCE`, `REQUIRES_HUMAN_REVIEW`) with `rule_engine_version` and `ai_provider` provenance.
6. **M6 — Smart Brand Repair Studio:** Evidence-backed replacement suggestions with inline proposal editing (`PATCH .../repairs/{repair_id}`), atomic repair application, and full manual editorial revisions (`POST .../submissions/{id}/revisions`) that create new immutable versions and force fresh verification without auto-approving.
7. **M7 — Human Review & Approval Gate:** Strict segregation enforcing that human reviewers sign off (`approved`, `changes_requested`, `rejected`) against the exact content SHA-256 hash; AI/automated checks never bypass human approval.
8. **M8 — Immutable Version History & Hash-Chained Audit Ledger:** Version diffs across every submission edit plus a workspace-scoped SHA-256 hash-chained `AuditLog` verifiable via `/audit-logs/verify-chain`.
9. **M9 — SHA-256 Approval Passports & Public-Safe Verifier:** Cryptographic HMAC-SHA256 certificates binding submission content SHA-256, evidence snapshot hash, compliance score, and reviewer sign-off, paired with an unauthenticated `POST /api/v1/passports/verify` endpoint that detects post-approval tampering without leaking internal workspace data.
10. **M10 — Brand Intelligence Dashboard:** Aggregated workspace metrics across compliance trends, channel readiness, finding categories, and Evidence Vault health.
11. **M11 — Visual & Campaign Governance:** Pillow-based dominant hex color extraction and distance comparison against workspace brand hex palettes, resolution checks, contrast estimation, and multi-channel campaign consistency summaries.
