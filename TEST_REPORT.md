# Test & Verification Report — Ajeesha A. Portfolio

**Execution Date:** 2026-12-27  
**Scope:** Pre-push verification across Cloudflare D1 integration and Vercel Node.js + libSQL + Mock Blob local runtime.

## 1. Local Verification Summary

| Suite | Command | Result | Details |
| :--- | :--- | :--- | :--- |
| Linter | `npm.cmd run lint` | **PASS** | `eslint public functions api scripts tests` — 0 errors |
| Production Build | `npm.cmd run build` | **PASS** | `31` required production assets verified |
| Unit Tests | `npm.cmd run test:unit` | **PASS** | `15/15` passed (`93.18%` statements, `100%` functions) |
| Integration Tests (D1) | `npm.cmd run test:integration` | **PASS** | `10/10` passed in `13.85s` |
| Vercel E2E (libSQL + Mock Blob) | `node scripts/run-vercel-e2e.mjs --workers=1` | **PASS** | `11/11` passed in `2.1m` |
| D1 → libSQL Migration Check | `node scripts/migrate-d1-to-turso.mjs` | **PASS** | `19/19` tables matched count & SHA-256 checksum parity (idempotent) |

## 2. Cloud Integration Status (Distinct from Local/Mocked Tests)

| Check | Status | Notes |
| :--- | :--- | :--- |
| Live Turso (`libsql://ajeesha-portfolio-ajeesha31t.aws-ap-south-1.turso.io`) | **NOT TESTED (BLOCKED)** | `TURSO_AUTH_TOKEN` missing in `.env` |
| Live Vercel Private Blob | **NOT TESTED (BLOCKED)** | `BLOB_READ_WRITE_TOKEN` / `VERCEL_OIDC_TOKEN` missing in `.env` |
| Live Vercel Deployment | **NOT TESTED (PAUSED)** | Awaiting cloud migration & authorization |
