import { sha256Hex, timingSafeEqual } from './crypto.js';
import { errorJson, parseCookies, SESSION_COOKIE_NAME } from './http.js';

export function getClientIp(request) {
  return (
    request.headers.get('CF-Connecting-IP') ||
    request.headers.get('X-Forwarded-For')?.split(',')[0]?.trim() ||
    '127.0.0.1'
  );
}

export async function getSession(request, env) {
  if (!env || !env.DB) return null;
  const cookies = parseCookies(request);
  const rawToken = cookies[SESSION_COOKIE_NAME];
  if (!rawToken || rawToken.length < 32) return null;

  const tokenHash = await sha256Hex(rawToken);
  const row = await env.DB.prepare(
    `SELECT s.id AS session_id, s.user_id, s.csrf_token, s.expires_at,
            u.username, u.email, u.role, u.is_active
     FROM admin_sessions s
     INNER JOIN admin_users u ON u.id = s.user_id
     WHERE s.token_hash = ? AND u.is_active = 1
     LIMIT 1`
  )
    .bind(tokenHash)
    .first();

  if (!row) return null;

  const expiresMs = Date.parse(row.expires_at.replace(' ', 'T') + 'Z');
  if (!Number.isFinite(expiresMs) || expiresMs <= Date.now()) {
    await env.DB.prepare('DELETE FROM admin_sessions WHERE id = ?').bind(row.session_id).run();
    return null;
  }

  return row;
}

export async function requireAdmin(request, env, options = {}) {
  const { verifyCsrf = false } = options;
  const session = await getSession(request, env);
  if (!session) {
    return {
      ok: false,
      response: errorJson('Authentication required.', 401, 'UNAUTHORIZED'),
    };
  }

  if (verifyCsrf) {
    const headerCsrf = request.headers.get('X-CSRF-Token') || '';
    if (!headerCsrf || !timingSafeEqual(headerCsrf, session.csrf_token)) {
      return {
        ok: false,
        response: errorJson('Invalid or missing CSRF token.', 403, 'CSRF_INVALID'),
      };
    }
  }

  return { ok: true, session };
}

export async function checkRateLimit(db, key, limit, windowSeconds) {
  const nowSec = Math.floor(Date.now() / 1000);
  const existing = await db
    .prepare('SELECT key, count, window_start FROM rate_limits WHERE key = ? LIMIT 1')
    .bind(key)
    .first();

  if (!existing || nowSec - existing.window_start >= windowSeconds) {
    await db
      .prepare(
        `INSERT INTO rate_limits (key, count, window_start) VALUES (?, 1, ?)
         ON CONFLICT(key) DO UPDATE SET count = 1, window_start = excluded.window_start`
      )
      .bind(key, nowSec)
      .run();
    return { allowed: true, remaining: limit - 1, resetAt: nowSec + windowSeconds };
  }

  if (existing.count >= limit) {
    return {
      allowed: false,
      remaining: 0,
      resetAt: existing.window_start + windowSeconds,
      retryAfter: Math.max(1, existing.window_start + windowSeconds - nowSec),
    };
  }

  await db
    .prepare('UPDATE rate_limits SET count = count + 1 WHERE key = ?')
    .bind(key)
    .run();
  return {
    allowed: true,
    remaining: Math.max(0, limit - (existing.count + 1)),
    resetAt: existing.window_start + windowSeconds,
  };
}

export async function logAudit(db, { userId = null, action, entityType, entityId = '', details = {}, ipAddress = '' }) {
  try {
    await db
      .prepare(
        `INSERT INTO audit_log (actor_user_id, action, entity_type, entity_id, details_json, ip_address)
         VALUES (?, ?, ?, ?, ?, ?)`
      )
      .bind(userId, action, entityType, String(entityId), JSON.stringify(details), ipAddress)
      .run();
  } catch {
    // Non-fatal audit logging failure should not crash primary operation
  }
}

export async function bumpContentVersion(db) {
  try {
    const version = `${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    await db
      .prepare(
        "INSERT OR REPLACE INTO site_settings (key, value, updated_at) VALUES ('content_version', ?, datetime('now'))"
      )
      .bind(version)
      .run();
    return version;
  } catch {
    return null;
  }
}
