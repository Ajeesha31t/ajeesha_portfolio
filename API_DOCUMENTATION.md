# REST API Documentation

All JSON responses return `{ "ok": true, ... }` on success or `{ "ok": false, "error": { "code": "...", "message": "..." } }` on failure.

## Public Endpoints

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/health` | Verifies D1 database connectivity |
| `GET` | `/api/public/bootstrap` | Returns profile, public social links, settings, and public resume (if enabled) |
| `GET` | `/api/public/projects` | Paginated published projects (`?featured=1&limit=24&offset=0`) |
| `GET` | `/api/public/projects/:slug` | Published project detail (`?preview=1` requires admin session) |
| `GET` | `/api/public/skills` | Published skill categories and skills |
| `GET` | `/api/public/journey` | Published education and experience |
| `GET` | `/api/public/research` | Published research entries |
| `GET` | `/api/public/certifications` | Published certifications and achievements |
| `POST` | `/api/contact` | Submits contact message (validated, honeypot-checked, rate-limited) |
| `GET` | `/api/media/:id` | Streams media file (`401` if `is_private = 1` without admin session) |

## Authentication Endpoints

| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/api/auth/login` | Authenticates admin, sets `HttpOnly` session cookie, returns `csrfToken` |
| `POST` | `/api/auth/logout` | Deletes session from D1 and clears cookie |
| `GET` | `/api/auth/me` | Returns current authenticated user and `csrfToken` |
| `POST` | `/api/auth/change-password` | Updates password (requires `X-CSRF-Token`) and revokes other sessions |

## Admin Endpoints (Require Session Cookie; Mutations Require `X-CSRF-Token`)

- `GET /api/admin/overview`
- `GET, PUT /api/admin/profile`
- `GET, POST /api/admin/projects` and `GET, PUT, PATCH, DELETE /api/admin/projects/:id`
- `GET, POST, PUT, DELETE /api/admin/skills`
- `GET, POST, PUT, DELETE /api/admin/education`
- `GET, POST, PUT, DELETE /api/admin/experience`
- `GET, POST, PUT, DELETE /api/admin/research`
- `GET, POST, PUT, DELETE /api/admin/certifications`
- `GET, POST, PUT, DELETE /api/admin/achievements`
- `GET, POST, PATCH, DELETE /api/admin/media`
- `GET, POST, PATCH, DELETE /api/admin/resume`
- `GET, POST, PUT, DELETE /api/admin/social-links`
- `GET, PATCH, DELETE /api/admin/messages`
- `GET, PUT /api/admin/settings`
- `GET, POST /api/admin/backup`
