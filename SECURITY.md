# Security Architecture

- **Password Storage**: PBKDF2-SHA256 (100,000 iterations) with unique 16-byte cryptographic salts per user. No default hardcoded passwords.
- **Session Management**: 256-bit random session tokens hashed with SHA-256 before storage in `admin_sessions`. Cookies use `HttpOnly`, `SameSite=Lax`, and `Secure` (in production HTTPS).
- **CSRF Protection**: Every mutating admin request (`POST`, `PUT`, `PATCH`, `DELETE`) requires a matching `X-CSRF-Token` header tied to the active session.
- **Rate Limiting**: D1-backed rate limits on `/api/auth/login` (10 requests / 15 min per IP hash) and `/api/contact` (5 requests / 15 min per IP hash).
- **Input & Upload Validation**: Parameterized SQL queries throughout, HTML escaping on all rendered strings, URL protocol allowlisting (`http:`, `https:`, `mailto:`), and strict magic-byte file signature verification for JPEG, PNG, WebP, and PDF uploads.
- **Security Headers**: Strict Content Security Policy (`default-src 'self'`), `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`.
