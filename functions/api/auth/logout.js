import { clearSessionCookie, isSecureRequest, json } from '../../lib/http.js';
import { getClientIp, getSession, logAudit } from '../../lib/auth.js';

export async function onRequestPost({ request, env }) {
  const session = await getSession(request, env);
  if (session) {
    await env.DB.prepare('DELETE FROM admin_sessions WHERE id = ?')
      .bind(session.session_id)
      .run();
    await logAudit(env.DB, {
      userId: session.user_id,
      action: 'logout',
      entityType: 'admin_sessions',
      entityId: session.session_id,
      ipAddress: getClientIp(request),
    });
  }

  const secure = isSecureRequest(request, env);
  return json(
    { ok: true, message: 'Logged out successfully.' },
    200,
    {
      'Set-Cookie': clearSessionCookie(secure),
      'Cache-Control': 'no-store',
    }
  );
}
