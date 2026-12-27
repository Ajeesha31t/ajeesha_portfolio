# Database Schema (`Cloudflare D1`)

Migrations are located in `migrations/`:
- `0001_initial_schema.sql` — Creates all 21 tables, foreign keys, unique constraints, and indexes.
- `0002_seed_initial_data.sql` — Idempotent (`INSERT OR IGNORE`) initial verified client data for Ajeesha A.

## Entities

1. `admin_users` — Admin credentials (PBKDF2-SHA256 hash + 16-byte random salt).
2. `admin_sessions` — Active sessions (`token_hash`, `csrf_token`, `expires_at`).
3. `profile` — Singleton (`id = 1`) client bio, tagline, location, availability, contact email, optional phone.
4. `projects` — Portfolio projects (`slug` unique, `publish_status` in `draft|published|archived`, `display_order`).
5. `project_metrics` — Evaluation metrics linked to `projects(id)` with `ON DELETE CASCADE`.
6. `project_technologies` — Tech stack tags linked to `projects(id)` with `ON DELETE CASCADE`.
7. `project_media` — Project gallery screenshots linked to `projects(id)` and `media(id)`.
8. `skill_categories` & `skills` — Categorized technical skills.
9. `education` — Degrees, institutions, periods, optional CGPA/percentage/logos/certificates.
10. `experience` — Roles, organizations, modes, periods, responsibilities JSON.
11. `research` — Academic research entries.
12. `certifications` — Verified certifications (draft until supporting details are added).
13. `achievements` — Hackathons, workshops, awards, achievements.
14. `media` — Base64-encoded JPEG/PNG/WebP/PDF assets (strict 750 KB limit per file for D1 row safety) with `is_private` flag.
15. `resume` — Uploaded PDF resume metadata linked to `media(id)` and `is_public` flag.
16. `social_links` — Public social/profile links.
17. `contact_messages` — Visitor submissions (`unread|read|archived`) + `ip_hash`.
18. `site_settings` — Key-value configuration (`opening_animation_enabled`, `show_resume_public`, etc.).
19. `audit_log` — Administrative action trail.
20. `rate_limits` — Fixed-window rate-limiting counters for login and contact submissions.
