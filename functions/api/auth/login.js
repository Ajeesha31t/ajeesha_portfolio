import {
  buildSessionCookie,
  errorJson,
  isSecureRequest,
  json,
  readJsonBody,
} from '../../lib/http.js';
import { generateTokenHex, sha256Hex, verifyPassword } from '../../lib/crypto.js';
import { checkRateLimit, getClientIp, logAudit } from '../../lib/auth.js';
import { sanitizeText } from '../../lib/validation.js';

export async function onRequestPost({ request, env }) {
  try {
    const body = await readJsonBody(request);
    if (!body.ok) return errorJson(body.error, 400, 'INVALID_BODY');

    const identifier = sanitizeText(body.data.username || body.data.email || '', 254).toLowerCase();
    const password = String(body.data.password || '');

    if (!identifier || !password) {
      return errorJson('Username/email and password are required.', 400, 'VALIDATION_ERROR');
    }

    const ip = getClientIp(request);
    const ipHash = await sha256Hex(ip);
    const rl = await checkRateLimit(env.DB, `login:${ipHash}`, 10, 900);
    if (!rl.allowed) {
      return errorJson(
        'Too many login attempts. Please wait before trying again.',
        429,
        'RATE_LIMITED',
        { retryAfter: rl.retryAfter }
      );
    }

    const user = await env.DB.prepare(
      `SELECT id, username, email, password_hash, salt, role, is_active
       FROM admin_users
       WHERE (lower(username) = ? OR lower(email) = ?) AND is_active = 1
       LIMIT 1`
    )
      .bind(identifier, identifier)
      .first();

    if (!user) {
      return errorJson('Invalid credentials.', 401, 'INVALID_CREDENTIALS');
    }

    const valid = await verifyPassword(password, user.salt, user.password_hash);
    if (!valid) {
      await logAudit(env.DB, {
        userId: user.id,
        action: 'login_failed',
        entityType: 'admin_users',
        entityId: user.id,
        ipAddress: ip,
      });
      return errorJson('Invalid credentials.', 401, 'INVALID_CREDENTIALS');
    }

    const rawToken = generateTokenHex(32);
    const tokenHash = await sha256Hex(rawToken);
    const csrfToken = generateTokenHex(24);
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000)
      .toISOString()
      .replace('T', ' ')
      .slice(0, 19);

    await env.DB.prepare(
      `INSERT INTO admin_sessions (user_id, token_hash, csrf_token, ip_address, user_agent, expires_at)
       VALUES (?, ?, ?, ?, ?, ?)`
    )
      .bind(
        user.id,
        tokenHash,
        csrfToken,
        ip,
        sanitizeText(request.headers.get('User-Agent') || '', 255),
        expiresAt
      )
      .run();

    await logAudit(env.DB, {
      userId: user.id,
      action: 'login_success',
      entityType: 'admin_sessions',
      entityId: user.id,
      ipAddress: ip,
    });

    const secure = isSecureRequest(request, env);
    return json(
      {
        ok: true,
        user: {
          id: user.id,
          username: user.username,
          email: user.email,
          role: user.role,
        },
        csrfToken,
      },
      200,
      {
        'Set-Cookie': buildSessionCookie(rawToken, secure, 86400),
        'Cache-Control': 'no-store',
      }
    );
  } catch {
    return errorJson('Authentication service error.', 500, 'INTERNAL_ERROR');
  }
}
