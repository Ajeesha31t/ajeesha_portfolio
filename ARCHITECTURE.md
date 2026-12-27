# System Architecture

## Overview

The application is built as a serverless edge web application hosted on **Cloudflare Pages** with **Cloudflare Pages Functions** for backend REST APIs and **Cloudflare D1** (SQLite) for persistent storage.

```
Browser (Public / Admin)
   │
   ▼
Cloudflare Pages Edge
   ├── Static Assets (public/: HTML, CSS, ES Modules, WebP/PNG, GSAP/Lucide)
   ├── functions/_middleware.js (SEO Meta, Open Graph, JSON-LD, CSP Headers, 404 status)
   ├── functions/robots.txt.js & functions/sitemap.xml.js
   └── functions/api/* (REST API + Auth + Media Streaming)
           │
           ▼
     Cloudflare D1 (SQLite)
```

## Public Routes

- `/` — Homepage (Hero matching approved reference + Featured Projects + Explore links)
- `/about` — Professional introduction, career objective, core strengths, languages
- `/projects` — Minimalist project grid (thumbnail, title, arrow)
- `/projects/:slug` — Individual project details (hides missing fields)
- `/skills` — Categorized technical skills (no fabricated percentages)
- `/journey` — Education & Experience timeline
- `/research` — Research studies
- `/certifications` — Verified certifications & achievements
- `/contact` — Email, copy email, social links, optional public resume, D1 contact form
- `/privacy` — Privacy policy

## Admin Routes (`/admin/*`)

- `/admin/login`
- `/admin/dashboard`
- `/admin/profile`
- `/admin/projects`
- `/admin/skills`
- `/admin/education`
- `/admin/experience`
- `/admin/research`
- `/admin/certifications`
- `/admin/achievements`
- `/admin/media`
- `/admin/resume`
- `/admin/social-links`
- `/admin/messages`
- `/admin/settings`
- `/admin/backup`
