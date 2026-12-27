# Deployment Checklist

**Target Platform:** Cloudflare Pages + Cloudflare D1 (Free Tier)  
**Repository:** `https://github.com/Ajeesha31t/ajeesha_portfolio.git`

## 1. Pre-Deployment Code & Security Checks

- [x] `npm.cmd run lint` passes with zero errors.
- [x] `npm.cmd run build` verifies all `31` required frontend assets.
- [x] `npm.cmd run test:unit` (`12/12`) and `npm.cmd run test:integration` (`10/10`) pass.
- [x] Playwright E2E suite passes (`10/10` with `--workers=1`).
- [x] `.gitignore` excludes `.env`, `.env.*`, `.dev.vars`, `.wrangler/`, `node_modules/`, `test-results/`, and database/backup files.
- [x] `.env.example` contains sanitized placeholders only (no real credentials or tokens).
- [x] No hardcoded admin passwords or developer-personal branding in `public/` or `functions/`.

## 2. Cloudflare Pages & D1 Production Setup

1. **Create D1 Database** in Cloudflare Dashboard (or `wrangler d1 create ajeesha-portfolio-db`).
2. **Update `wrangler.toml`** with the real production `database_id` (replace `REPLACE_WITH_CLIENT_D1_DATABASE_ID`).
3. **Apply D1 Migrations to Remote**:
   ```powershell
   npx.cmd wrangler d1 migrations apply DB --remote
   ```
4. **Configure Cloudflare Pages Project**:
   - Connect `https://github.com/Ajeesha31t/ajeesha_portfolio.git`
   - Build command: `npm run build`
   - Build output directory: `public`
   - Bind D1 database variable `DB` to the production D1 database.
   - Set environment variables in Cloudflare Pages Settings:
     - `SESSION_SECRET` (64-char random hex secret)
     - `APP_ENV=production`
     - `SITE_URL=https://<your-pages-subdomain>.pages.dev`
5. **Initialize Production Admin Account**:
   ```powershell
   node scripts/init-admin.mjs --remote --username ajeesha --email ajeesha.a31t@gmail.com
   ```
6. **Post-Deploy Smoke Verification**:
   - Verify `/api/health` returns `200 OK`.
   - Verify `/`, `/about`, `/projects`, `/skills`, `/contact` load with 3D hero and no console errors.
   - Log in at `/admin/login`, verify profile/project/resume upload & anonymous resume download.

## 3. Vercel Compatibility Note

`vercel.json` is preserved for static compatibility, but the backend APIs (`functions/`) and database (`D1` SQLite binding) are built specifically for **Cloudflare Pages Functions + Cloudflare D1**. Deploying to Vercel without migrating `functions/` to Vercel Serverless Functions and replacing D1 with an external database is not supported out of the box.
