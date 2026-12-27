import { errorJson, json, readJsonBody } from '../../lib/http.js';
import { getClientIp, logAudit, requireAdmin } from '../../lib/auth.js';
import { generateTokenHex, hashPassword, verifyPassword } from '../../lib/crypto.js';

export async function onRequestPost({ request, env }) {
  const auth = await requireAdmin(request, env, { verifyCsrf: true });
  if (!auth.ok) return auth.response;

  const body = await readJsonBody(request);
  if (!body.ok) return errorJson(body.error, 400, 'INVALID_BODY');

  const currentPassword = String(body.data.currentPassword || '');
  const newPassword = String(body.data.newPassword || '');

  if (!currentPassword || newPassword.length < 10) {
    return errorJson(
      'Current password is required and new password must be at least 10 characters.',
      400,
      'VALIDATION_ERROR'
    );
  }

  const user = await env.DB.prepare(
    'SELECT id, password_hash, salt FROM admin_users WHERE id = ? LIMIT 1'
  )
    .bind(auth.session.user_id)
    .first();

  if (!user || !(await verifyPassword(currentPassword, user.salt, user.password_hash))) {
    return errorJson('Current password is incorrect.', 401, 'INVALID_CREDENTIALS');
  }

  const newSalt = generateTokenHex(16);
  const newHash = await hashPassword(newPassword, newSalt);

  await env.DB.prepare(
    "UPDATE admin_users SET password_hash = ?, salt = ?, updated_at = datetime('now') WHERE id = ?"
  )
    .bind(newHash, newSalt, user.id)
    .run();

  // Invalidate all other sessions for security
  await env.DB.prepare('DELETE FROM admin_sessions WHERE user_id = ? AND id != ?')
    .bind(user.id, auth.session.session_id)
    .run();

  await logAudit(env.DB, {
    userId: user.id,
    action: 'password_changed',
    entityType: 'admin_users',
    entityId: user.id,
    ipAddress: getClientIp(request),
  });

  return json({ ok: true, message: 'Password updated successfully.' }, 200, {
    'Cache-Control': 'no-store',
  });
}
