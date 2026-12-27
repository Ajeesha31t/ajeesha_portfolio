# Deployment Guide (Windows PowerShell & Client Ownership)

1. Install dependencies: `npm.cmd install`
2. Sign in with client Cloudflare account: `npx.cmd wrangler login`
3. Create production D1 database: `npx.cmd wrangler d1 create ajeesha-portfolio-db`
4. Update `database_id` in `wrangler.toml`.
5. Apply all 3 migrations to production D1:
   ```powershell
   npx.cmd wrangler d1 migrations apply DB --remote
   ```
6. Create Ajeesha A.’s production admin account:
   ```powershell
   node scripts/init-admin.mjs --remote --username ajeesha --email ajeesha.a31t@gmail.com
   ```
7. Deploy to Cloudflare Pages:
   ```powershell
   npx.cmd wrangler pages deploy public --project-name=ajeesha-portfolio
   ```
   Bind `DB` → `ajeesha-portfolio-db` and set `APP_ENV=production` in Cloudflare Pages settings.
