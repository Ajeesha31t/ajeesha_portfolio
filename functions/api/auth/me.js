import { errorJson, json } from '../../lib/http.js';
import { getSession } from '../../lib/auth.js';

export async function onRequestGet({ request, env }) {
  const session = await getSession(request, env);
  if (!session) {
    return errorJson('Not authenticated.', 401, 'UNAUTHORIZED');
  }
  return json(
    {
      ok: true,
      user: {
        id: session.user_id,
        username: session.username,
        email: session.email,
        role: session.role,
      },
      csrfToken: session.csrf_token,
    },
    200,
    { 'Cache-Control': 'no-store' }
  );
}
