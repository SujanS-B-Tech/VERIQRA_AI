# Veriqra AI — Technology & AI/API Disclosure

In accordance with engineering transparency standards, this document states **exactly** which verification engines, libraries, and third-party APIs are active in the current repository.

## 1. AI & Rule-Engine Disclosure (No Unverified External LLM Calls)

- **Active Verification Engine:** Deterministic Rule & Evidence Verification Engine (`rule_engine_version: "1.0.0"`, `ai_provider: "none"`).
- **How Verification Works:**
  - ClaimGuard segments content deterministically and cross-references numeric percentages, trigger terms, normalized token overlap against `ApprovedFact` rows in the workspace vault, fact expiration timestamps (`is_currently_valid()`), regex-bound prohibited/preferred/trademark/required terminology checks, mandatory channel disclaimers, and active guideline rules.
  - Every `VerificationRun` explicitly records `engine_mode`, `rule_engine_version`, and `ai_provider` so no user or reviewer can mistake deterministic evidence matching for a generative LLM judgment.
- **No Paid or External LLM Keys Required:** Veriqra AI does **not** send user drafts to OpenAI, Anthropic, Google Gemini, or any third-party cloud LLM API during verification. There are no hidden API keys or synthetic accuracy benchmarks. Future hybrid LLM provider interfaces remain strictly separated behind explicit configuration (`AI_PROVIDER`), with human sign-off remaining mandatory regardless of engine mode.

## 2. Document & Image Processing Libraries (Local Only)

| Capability | Actual Library Used | Scope |
|---|---|---|
| PDF Extraction | `PyMuPDF` (`fitz`) + `pypdf` fallback | Local server-side text extraction and page counting |
| Word Extraction | `python-docx` | Local paragraph and table row extraction |
| Visual Governance | `Pillow` (`PIL`) | Local dimension check, resolution threshold check, dominant color quantization & hex RGB distance vs. workspace palette |
| Password Hashing | `bcrypt` | Salted cryptographic password hashing |
| Session Auth | `python-jose` (HS256) | Signed JWT access tokens with `jti` revocation check |
| Certificates | Python `hashlib` & `hmac` | SHA-256 content fingerprints, hash-chained audit logs, HMAC-SHA256 Approval Passports |

## 3. Core Web & Runtime Stack

- **Backend:** FastAPI, Starlette, Uvicorn, SQLAlchemy 2.0, Alembic, Pydantic v2, SQLite (dev) / PostgreSQL + `psycopg2-binary` (container/prod config).
- **Frontend:** React 19, TypeScript, Vite 8, Tailwind CSS 3, Lucide React icons, `oxlint`, Vitest, React Testing Library, `jsdom`.
