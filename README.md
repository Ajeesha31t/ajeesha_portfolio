# Ajeesha A. — Dynamic AI & Data Science Portfolio

A production-ready, client-owned dynamic personal portfolio website for **Ajeesha A.** built with **HTML5, CSS3, Vanilla JavaScript ES Modules, Three.js, GSAP, Cloudflare Pages Functions, and Cloudflare D1** under a zero-cost architecture.

## Key Features

- **Approved Intelligence Portal UI & Real 3D Hero**: Warm ivory (`#FAF8F6`), vibrant orange (`#FF803B` / `#EF681F`), soft peach (`#FFB46D`), and charcoal (`#171717`) theme with locally hosted `Plus Jakarta Sans`, `Manrope`, and `JetBrains Mono` fonts, a Three.js layered 3D Intelligence Portal background, CSS fallback mode (`?fallback3d=1`), and reduced-motion support.
- **Full Dynamic Content Engine & Live Sync**: Profile (with interactive crop/zoom/position editor), Projects (with cover image, multi-screenshot gallery, reordering, captions, and fullscreen lightbox), Skills, Education, Experience, Research, Certifications, Achievements, Media Library, Resume PDF management, Social Links, Contact Messages, Site Settings, and JSON Backup/Restore stored in Cloudflare D1 with version-based live synchronization.
- **Client Admin Dashboard (`/admin/login`)**: Non-technical management interface with draft/preview/publish workflows, confirmation dialogs, rate-limited authentication, and CSRF-protected mutations.
- **SEO & Accessibility**: Server-side meta/Open Graph/JSON-LD injection via `functions/_middleware.js`, dynamic `/sitemap.xml` and `/robots.txt`, custom 404, and WCAG 2.2 AA compliance verified with Axe.

## Organized Project Structure

```text
ajeesha_portfolio/
├── .env.example                 # Sanitized environment variable template
├── .github/workflows/ci.yml     # CI lint, build, unit & integration workflow
├── .gitignore                   # Ignores node_modules, .wrangler, .dev.vars, test artifacts
├── wrangler.toml                # Cloudflare Pages & D1 binding configuration
├── vercel.json                  # Vercel static/compatibility configuration
├── package.json                 # Scripts and minimal runtime/dev dependencies
├── migrations/                  # Cloudflare D1 SQL migrations (0001 - 0003)
├── functions/                   # Cloudflare Pages Functions backend
│   ├── _middleware.js           # Security headers, canonical URLs, SEO meta injection
│   ├── robots.txt.js            # Dynamic robots.txt endpoint
│   ├── sitemap.xml.js           # Dynamic sitemap.xml endpoint
│   ├── lib/                     # Auth, crypto, HTTP helpers, validation, content queries
│   └── api/
│       ├── health.js            # Health check endpoint
│       ├── contact.js           # Public contact form endpoint
│       ├── auth/                # Login, logout, session, password change
│       ├── public/              # Public portfolio, projects, resume, version endpoints
│       ├── media/               # Media serving endpoint
│       └── admin/               # Protected CRUD, upload, settings, backup/restore
├── public/                      # Static frontend (Vanilla ES modules)
│   ├── index.html               # Public SPA shell
│   ├── admin/index.html         # Admin SPA shell
│   ├── css/                     # Design tokens, local fonts, public & admin styles
│   ├── js/
│   │   ├── app.js               # Client router & live-sync subscriber
│   │   ├── animations.js        # Opening sequence & GSAP/ScrollTrigger animations
│   │   ├── three-hero.js        # Three.js Intelligence Portal 3D hero scene
│   │   ├── utils.js             # Shared DOM & formatting helpers
│   │   ├── views/               # Public page views (home.js, pages.js)
│   │   └── admin*.js            # Admin dashboard, API client, photo & gallery editors
│   ├── assets/fonts/            # Locally hosted woff2 fonts
│   ├── assets/images/           # Client portrait assets
│   └── vendor/                  # Locally bundled gsap, ScrollTrigger, three.js
├── scripts/                     # Build verification, admin init, perf audit, E2E runner
├── tests/                       # Unit, D1 integration, and Playwright E2E suites
└── docs/                        # Client admin, backup/restore, and deployment guides
```

## Quick Start (Windows PowerShell)

```powershell
# 1. Install dependencies
npm.cmd install

# 2. Apply local D1 database migrations and seed data
$env:XDG_CONFIG_HOME="c:\ajeesha_portfolio\.wrangler\config"
npm.cmd run db:migrate:local

# 3. Create your local admin account (choose a strong password >= 10 chars)
node scripts/init-admin.mjs --local --username ajeesha --email ajeesha.a31t@gmail.com

# 4. Start local development server
npm.cmd run dev
```

Open `http://127.0.0.1:8788` for the public website and `http://127.0.0.1:8788/admin/login` for the admin dashboard.

## Verification Commands

```powershell
npm.cmd run lint
npm.cmd run build
npm.cmd run test:unit
npm.cmd run test:integration
node scripts/run-e2e.mjs --workers=1
node scripts/run-vercel-e2e.mjs --workers=1
```

## Vercel + Turso + Vercel Blob Setup

1. Copy `.env.example` to `.env` and fill in `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN`, `BLOB_READ_WRITE_TOKEN`, and `SESSION_SECRET`.
2. Migrate local D1 data and public media:
   ```powershell
   npm.cmd run db:migrate:turso
   npm.cmd run media:migrate:blob
   ```
3. Test locally with the Vercel Node.js server:
   ```powershell
   npm.cmd run dev:vercel
   ```

## Documentation

- [CLEANUP_REPORT.md](file:///c:/ajeesha_portfolio/CLEANUP_REPORT.md) — Codebase audit, removed files, and stability fixes
- [TEST_REPORT.md](file:///c:/ajeesha_portfolio/TEST_REPORT.md) — Verified lint, build, unit, integration, and E2E results
- [DEPLOYMENT_CHECKLIST.md](file:///c:/ajeesha_portfolio/DEPLOYMENT_CHECKLIST.md) — Pre-deployment & production checklist
- [docs/DEPLOYMENT_GUIDE.md](file:///c:/ajeesha_portfolio/docs/DEPLOYMENT_GUIDE.md) — Deployment instructions
- [docs/CLIENT_ADMIN_USER_GUIDE.md](file:///c:/ajeesha_portfolio/docs/CLIENT_ADMIN_USER_GUIDE.md) — Non-technical admin guide for Ajeesha A.
- [docs/BACKUP_AND_RESTORE.md](file:///c:/ajeesha_portfolio/docs/BACKUP_AND_RESTORE.md) — Database backup & recovery procedures
