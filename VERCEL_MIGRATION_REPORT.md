# Vercel + Turso + Vercel Blob Migration & Verification Report

**Project:** Ajeesha A. Dynamic AI Portfolio  
**Date:** 2026-12-27  
**Status:** Local Migration & Testing Complete — **PAUSED BEFORE LIVE CLOUD MIGRATION / PUSH / DEPLOY**

## 1. Architecture Implemented

- **Vercel Node.js Backend (`api/index.js`)**: Single unified Node.js Serverless Function (well within Vercel Hobby's 12-function limit) bridging Node `(req, res)` to Web `Request`/`Response` handlers for all `/api/*`, `/robots.txt`, and `/sitemap.xml` routes.
- **Turso / libSQL Adapter (`api/_lib/db.js`)**: Wraps `@libsql/client` with the D1 `.prepare().bind().first()/.all()/.run()` and transactional `.batch()` interface so all SQL queries run parameterized on Turso/libSQL or local `file:` SQLite.
- **Vercel Blob Storage Adapter (`api/_lib/blob.js`)**:
  - Public media (`is_private = 0`) uses `@vercel/blob` (`access: 'public'`) in production and `MOCK_BLOB_DIR` in local automated tests.
  - Private files (`is_private = 1`, e.g., private resumes/certificates) are stored in Turso `media.data_base64` (`storage_provider = 'db'`), never in public Blob storage, and gated behind `getSession()`.
- **Migration & Backup Scripts**:
  - `scripts/migrate-d1-to-turso.mjs`: Idempotent schema + data migration from D1 SQLite to Turso/libSQL with `INSERT OR IGNORE`, `sqlite_sequence` sync, and 100% row-count + SHA-256 checksum verification across all 19 tables.
  - `scripts/migrate-media-to-blob.mjs`: Migrates public `media` blobs (`is_private = 0`) to Vercel Blob (or local mock Blob), preserving private media in DB.
  - `scripts/dev-vercel.mjs` & `scripts/run-vercel-e2e.mjs`: Local Vercel Node.js server and automated E2E runner.

## 2. Local Verification Results vs. Live Cloud Status

| Check | Environment | Result | Notes |
| :--- | :--- | :--- | :--- |
| `npm.cmd run lint` | Local | **PASS** | `eslint public functions api scripts tests` — 0 errors |
| `npm.cmd run build` | Local | **PASS** | `31` required production assets verified |
| `npm.cmd run test:unit` | Local | **PASS** | `15/15` passed |
| `node scripts/migrate-d1-to-turso.mjs` | Local SQLite (`file:.tmp/local-turso.db`) | **PASS** | 19/19 tables matched exact row counts and SHA-256 checksums (`admin_users: 1`, `media: 47`, `profile: 1`, `projects: 5`, `skills: 36`, `education: 2`, `experience: 3`, `audit_log: 917`) |
| `node scripts/migrate-media-to-blob.mjs` | Local Mock Blob (`.tmp/mock-blob`) | **PASS** | `34` public media items migrated; private items preserved in DB |
| `node scripts/run-vercel-e2e.mjs --workers=1` | Local Vercel Node (`api/index.js`) + libSQL + Mock Blob | **PASS** | `11/11` Playwright E2E tests passed (routes, 12 viewports, WCAG 2.2 AA, admin CRUD, incognito resume download, animations, >=48px hero gap, hybrid contact, profile photo crop, project gallery, 15 dual-browser real-time sync checks) |
| Live Turso Cloud DB Migration | Cloud Turso (`libsql://...`) | **NOT TESTED (BLOCKED)** | Awaiting `TURSO_DATABASE_URL` & `TURSO_AUTH_TOKEN` |
| Live Vercel Blob Upload/Serve | Cloud Vercel Blob | **NOT TESTED (BLOCKED)** | Awaiting `BLOB_READ_WRITE_TOKEN` |
| Live Vercel Deployment & GitHub Push | Vercel + GitHub | **NOT TESTED (BLOCKED)** | Paused pending user approval and remote configuration |

## 3. Required Environment Variables for Live Cloud Setup

Set these in local `.env` (for running live migration scripts) and in **Vercel Project → Settings → Environment Variables** (never commit `.env` to Git):

- `TURSO_DATABASE_URL` — `libsql://<db-name>-<org>.turso.io`
- `TURSO_AUTH_TOKEN` — Turso database read/write auth token
- `BLOB_READ_WRITE_TOKEN` — Vercel Blob store token
- `SESSION_SECRET` — 64-character random hex secret
- `APP_ENV` — `production`
- `SITE_URL` — `https://<your-project>.vercel.app`
- `ENABLE_EMAIL_NOTIFICATIONS` — `false` (optional; set `true` + `BREVO_API_KEY` or `RESEND_API_KEY` + `EMAIL_FROM` later)

## 4. Next Steps (After Providing Credentials)

1. Configure GitHub remote: `git remote add origin https://github.com/Ajeesha31t/ajeesha_portfolio.git`
2. Run live DB & media migration from `.env`:
   - `npm.cmd run db:migrate:turso`
   - `npm.cmd run media:migrate:blob`
3. Push to GitHub and deploy on Vercel.

## 5. Verdict

- **Local Vercel + libSQL + Mock Blob Readiness**: **GO** (`11/11` E2E, `15/15` unit, `19/19` table checksum parity).
- **Live Cloud Deployment**: **PAUSED / AWAITING CREDENTIALS** (`TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN`, `BLOB_READ_WRITE_TOKEN`).
